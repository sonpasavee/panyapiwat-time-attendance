import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const applyRequested = process.argv.includes("--apply");
const confirmation = "REPAIR ATTENDANCE TERMS IN PRODUCTION";

function readEnvValue(name) {
  const contents = readFileSync(path.join(root, ".env"), "utf8");
  const matches = contents
    .split(/\r?\n/)
    .map((line) => line.match(new RegExp(`^\\s*${name}\\s*=\\s*(.*)$`)))
    .filter(Boolean);

  if (matches.length !== 1) {
    throw new Error(`Expected exactly one ${name} entry in .env`);
  }

  let value = matches[0][1].trim();
  if (
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")))
  ) {
    value = value.slice(1, -1);
  }
  return value;
}

function getProductionUrl() {
  const productionUrl = readEnvValue("DATABASE_URL_PROD");
  const developmentUrl = readEnvValue("DATABASE_URL");

  if (!productionUrl.startsWith("postgres://") && !productionUrl.startsWith("postgresql://")) {
    throw new Error("DATABASE_URL_PROD must be a PostgreSQL URL");
  }
  if (productionUrl === developmentUrl) {
    throw new Error("DATABASE_URL_PROD must not match DATABASE_URL");
  }

  const parsed = new URL(productionUrl);
  if (["localhost", "127.0.0.1", "::1"].includes(parsed.hostname)) {
    throw new Error("DATABASE_URL_PROD must point to a remote database");
  }
  return productionUrl;
}

const candidateCte = `
  WITH matches AS (
    SELECT
      a."id" AS attendance_id,
      a."academicTermId" AS current_term_id,
      (array_agg(t."id" ORDER BY t."academicYear" DESC, t."semester" DESC))[1] AS matched_term_id,
      COUNT(t."id")::int AS matching_term_count
    FROM "Attendance" a
    LEFT JOIN "AcademicTerm" t
      ON t."startDate" IS NOT NULL
     AND t."endDate" IS NOT NULL
     AND a."workDate" BETWEEN t."startDate" AND t."endDate"
    GROUP BY a."id", a."academicTermId"
  )`;

async function main() {
  const databaseUrl = getProductionUrl();
  if (applyRequested && process.argv.includes("--confirm") === false) {
    throw new Error(`Applying changes requires --confirm ${confirmation}`);
  }
  if (applyRequested && process.argv.join(" ").includes(confirmation) === false) {
    throw new Error(`Confirmation text did not match: ${confirmation}`);
  }

  const client = new Client({
    connectionString: databaseUrl,
    connectionTimeoutMillis: 10_000,
  });
  await client.connect();

  try {
    if (applyRequested) {
      await client.query("BEGIN");
      await client.query('LOCK TABLE "AcademicTerm" IN SHARE MODE');
      await client.query('LOCK TABLE "Attendance" IN SHARE ROW EXCLUSIVE MODE');
    }

    const summary = await client.query(`
      ${candidateCte}
      SELECT
        COUNT(*) FILTER (
          WHERE matching_term_count = 1
            AND current_term_id IS DISTINCT FROM matched_term_id
        )::int AS repairable_rows,
        COUNT(*) FILTER (WHERE matching_term_count = 0)::int AS no_matching_term_rows,
        COUNT(*) FILTER (WHERE matching_term_count > 1)::int AS overlapping_term_rows
      FROM matches
    `);

    const examples = await client.query(`
      ${candidateCte}
      SELECT
        m.attendance_id,
        to_char(a."workDate", 'YYYY-MM-DD') AS work_date,
        m.current_term_id,
        current_term."academicYear" AS current_academic_year,
        current_term."semester" AS current_semester,
        m.matched_term_id,
        matched_term."academicYear" AS matched_academic_year,
        matched_term."semester" AS matched_semester
      FROM matches m
      JOIN "Attendance" a ON a."id" = m.attendance_id
      LEFT JOIN "AcademicTerm" current_term ON current_term."id" = m.current_term_id
      LEFT JOIN "AcademicTerm" matched_term ON matched_term."id" = m.matched_term_id
      WHERE m.matching_term_count = 1
        AND m.current_term_id IS DISTINCT FROM m.matched_term_id
      ORDER BY a."workDate", a."id"
      LIMIT 30
    `);

    console.log(applyRequested ? "Production repair preview (transaction locked):" : "Production dry run:");
    console.table(summary.rows[0]);
    console.log("Sample rows that would be reassigned (maximum 30):");
    console.table(examples.rows);

    if (!applyRequested) {
      console.log("No records were changed. Add --apply --confirm \"REPAIR ATTENDANCE TERMS IN PRODUCTION\" to apply.");
      return;
    }

    const updated = await client.query(`
      ${candidateCte}
      UPDATE "Attendance" a
      SET "academicTermId" = m.matched_term_id,
          "updatedAt" = CURRENT_TIMESTAMP
      FROM matches m
      WHERE a."id" = m.attendance_id
        AND m.matching_term_count = 1
        AND m.current_term_id IS DISTINCT FROM m.matched_term_id
      RETURNING a."id"
    `);
    await client.query("COMMIT");
    console.log(`Committed ${updated.rowCount} attendance term link repairs.`);
    console.log("Rows with no matching term or overlapping term dates were left unchanged.");
  } catch (error) {
    if (applyRequested) await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
