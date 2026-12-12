import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationName = "20261212151000_add_active_term_attendance";
const term = { academicYear: 2569, semester: 1, label: "1/2569" };
const migrationFile = path.join(root, "prisma", "migrations", migrationName, "migration.sql");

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

function getProdUrl() {
  const prodUrl = readEnvValue("DATABASE_URL_PROD");
  const devUrl = readEnvValue("DATABASE_URL");

  if (!prodUrl.startsWith("postgres://") && !prodUrl.startsWith("postgresql://")) {
    throw new Error("DATABASE_URL_PROD is not a PostgreSQL URL");
  }
  if (prodUrl === devUrl) {
    throw new Error("DATABASE_URL_PROD must not match DATABASE_URL");
  }
  const parsed = new URL(prodUrl);
  if (["localhost", "127.0.0.1", "::1"].includes(parsed.hostname)) {
    throw new Error("DATABASE_URL_PROD must point to a remote production database");
  }
  return prodUrl;
}

function runPrisma(args, databaseUrl) {
  const command = process.platform === "win32" ? "npx.cmd" : "npx";
  const result = spawnSync(
    command,
    ["prisma", ...args, "--config", "prisma7.config.ts"],
    {
      cwd: root,
      env: { ...process.env, DATABASE_URL: databaseUrl },
      encoding: "utf8",
      shell: process.platform === "win32",
    },
  );

  if (result.error) {
    throw new Error(`Could not run Prisma CLI: ${result.error.message}`);
  }

  return {
    exitCode: result.status ?? 1,
    output: `${result.stdout ?? ""}\n${result.stderr ?? ""}`,
  };
}

function getPendingMigrations(statusOutput) {
  return [
    ...statusOutput.matchAll(/^\s*(\d{14}_[A-Za-z0-9_]+)\s*$/gm),
  ].map((match) => match[1]);
}

async function queryDatabase(databaseUrl, operation) {
  const client = new Client({
    connectionString: databaseUrl,
    connectionTimeoutMillis: 10_000,
  });

  await client.connect();
  try {
    return await operation(client);
  } finally {
    await client.end();
  }
}

async function readPreflight(databaseUrl) {
  return queryDatabase(databaseUrl, async (client) => {
    const result = await client.query(
      `SELECT
         (SELECT COUNT(*)::int FROM "AcademicTerm"
          WHERE "academicYear" = $1 AND "semester" = $2) AS term_count,
         (SELECT COUNT(*)::int FROM "Attendance") AS attendance_count`,
      [term.academicYear, term.semester],
    );
    return result.rows[0];
  });
}

async function backfillLegacyAttendance(databaseUrl, preMigrationAttendanceCount) {
  return queryDatabase(databaseUrl, async (client) => {
    await client.query("BEGIN");
    try {
      await client.query(
        `INSERT INTO "AcademicTerm" ("id", "academicYear", "semester", "isActive", "createdAt")
         VALUES ($1, $2, $3, false, CURRENT_TIMESTAMP)
         ON CONFLICT ("academicYear", "semester") DO NOTHING`,
        [randomUUID(), term.academicYear, term.semester],
      );

      const targetTerm = await client.query(
        `SELECT "id" FROM "AcademicTerm"
         WHERE "academicYear" = $1 AND "semester" = $2`,
        [term.academicYear, term.semester],
      );
      if (targetTerm.rowCount !== 1) {
        throw new Error(`Could not resolve the AcademicTerm record for ${term.label}`);
      }

      const migration = await client.query(
        `SELECT "finished_at"
         FROM "_prisma_migrations"
         WHERE "migration_name" = $1
           AND "finished_at" IS NOT NULL
           AND "rolled_back_at" IS NULL`,
        [migrationName],
      );
      if (migration.rowCount !== 1) {
        throw new Error("Could not resolve the successful migration timestamp");
      }
      const migrationFinishedAt = migration.rows[0].finished_at;

      const counts = await client.query(
        `SELECT
           (SELECT COUNT(*)::int FROM "Attendance"
            WHERE "academicTermId" IS NULL AND "createdAt" <= $1) AS legacy_unassigned,
           (SELECT COUNT(*)::int FROM "Attendance"
            WHERE "academicTermId" IS NULL AND "createdAt" > $1) AS post_migration_unassigned`,
        [migrationFinishedAt],
      );
      const legacyUnassigned = counts.rows[0].legacy_unassigned;
      const postMigrationUnassigned = counts.rows[0].post_migration_unassigned;

      if (
        preMigrationAttendanceCount !== null &&
        legacyUnassigned !== preMigrationAttendanceCount
      ) {
        throw new Error(
          "Attendance count changed during migration; backfill was stopped for review",
        );
      }

      const updated = await client.query(
        `UPDATE "Attendance"
         SET "academicTermId" = $1
         WHERE "academicTermId" IS NULL AND "createdAt" <= $2`,
        [targetTerm.rows[0].id, migrationFinishedAt],
      );
      if (updated.rowCount !== legacyUnassigned) {
        throw new Error("Backfill row count changed unexpectedly");
      }

      const verification = await client.query(
        `SELECT
           (SELECT COUNT(*)::int FROM "Attendance" a
            WHERE a."academicTermId" = $1) AS attendance_in_term,
           (SELECT COUNT(*)::int FROM "Attendance"
            WHERE "academicTermId" IS NULL) AS attendance_still_unassigned,
           (SELECT "isActive" FROM "AcademicTerm" WHERE "id" = $1) AS term_is_active`,
        [targetTerm.rows[0].id],
      );

      await client.query("COMMIT");
      return {
        term: term.label,
        updatedAttendanceRows: updated.rowCount,
        postMigrationUnassigned,
        ...verification.rows[0],
      };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}

async function main() {
  const prodUrl = getProdUrl();
  if (!readFileSync(migrationFile, "utf8")) {
    throw new Error(`Migration file is empty: ${migrationName}`);
  }

  if (process.argv.includes("--dry-run")) {
    console.log("Dry run passed: production URL and migration file are present; no database was contacted.");
    return;
  }

  const status = runPrisma(["migrate", "status"], prodUrl);
  const pending = getPendingMigrations(status.output);
  const unexpected = pending.filter((name) => name !== migrationName);
  if (unexpected.length > 0) {
    throw new Error(`Unexpected pending migrations: ${unexpected.join(", ")}`);
  }
  if (status.exitCode !== 0 && pending.length === 0) {
    throw new Error("Could not verify production migration status; no changes were made.");
  }

  const preflight = await readPreflight(prodUrl);
  if (preflight.term_count > 1) {
    throw new Error(`More than one AcademicTerm record exists for ${term.label}`);
  }

  console.log("Production URL loaded from .env (value hidden).");
  console.log(`Pending migration: ${pending.length ? migrationName : "none"}`);
  console.log(`AcademicTerm ${term.label} records: ${preflight.term_count}`);
  console.log(`Attendance rows before migration: ${preflight.attendance_count}`);
  console.log("Existing unassigned Attendance rows will be linked to this term.");
  console.log("The script will not activate the term or set term date ranges.");

  const readline = createInterface({ input: stdin, output: stdout });
  let confirmation;
  try {
    confirmation = await readline.question(
      `Type APPLY PROD MIGRATION AND BACKFILL ${term.label} to continue: `,
    );
  } finally {
    readline.close();
  }
  if (confirmation !== `APPLY PROD MIGRATION AND BACKFILL ${term.label}`) {
    console.log("Cancelled. No changes were made.");
    return;
  }

  if (pending.length === 1) {
    const deployment = runPrisma(["migrate", "deploy"], prodUrl);
    if (deployment.exitCode !== 0) {
      throw new Error("Prisma migration deployment failed; Attendance backfill was not attempted.");
    }
    console.log("Prisma migration applied.");
  } else {
    console.log("Migration is already applied.");
  }

  const result = await backfillLegacyAttendance(
    prodUrl,
    pending.length === 1 ? preflight.attendance_count : null,
  );
  console.log(JSON.stringify(result));
  if (result.postMigrationUnassigned > 0) {
    console.warn(
      "Some Attendance rows created after the migration remain unassigned and were not classified as 1/2569.",
    );
  }
}

main().catch((error) => {
  console.error(`Production preparation stopped: ${error.message}`);
  process.exitCode = 1;
});
