
import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";

import { promisify } from "node:util";
import { cookies } from "next/headers";
import { connection } from "next/server";
import {
  argon2id,
  argon2Verify,
  setWASMModules,
} from "argon2-wasm-edge";
// Cloudflare Workers requires the WASM modules to be statically bundled.
// @ts-expect-error The Worker bundler provides the .wasm module type.
import argon2WASM from "argon2-wasm-edge/wasm/argon2.wasm?module";
// @ts-expect-error The Worker bundler provides the .wasm module type.
import blake2bWASM from "argon2-wasm-edge/wasm/blake2b.wasm?module";

import { ApiError } from "@/lib/api";
import {
  createSession as createSessionRecord,
  deleteLoginAttempt,
  deleteSession,
  findLoginAttempt,
  findSession,
  updateLoginAttempt,
  upsertLoginAttempt,
} from "@/repositories/auth.repository";

const scrypt = promisify(scryptCallback);

setWASMModules({ argon2WASM, blake2bWASM });

const COOKIE = "attendance_session";
const MAX_AGE = 60 * 60 * 8;

type Role = "ADMIN" | "STUDENT";

function tokenHash(token: string) {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

export async function hashPassword(password: string) {
  return argon2id({
    password,
    salt: randomBytes(16),
    memorySize: 19456,
    iterations: 2,
    parallelism: 1,
    hashLength: 32,
    outputType: "encoded",
  });
}

export async function verifyPassword(
  password: string,
  stored: string,
) {
  if (stored.startsWith("$argon2id$")) {
    try {
      return await argon2Verify({ password, hash: stored });
    } catch (error) {
      // Do not log the password or the stored hash. The message is enough to
      // distinguish a WASM/runtime failure from an ordinary wrong password.
      console.error(
        "Argon2id password verification failed",
        error instanceof Error ? error.message : "unknown error",
      );
      return false;
    }
  }

  const [algorithm, saltText, hashText] = stored.split("$");

  if (algorithm !== "scrypt" || !saltText || !hashText) {
    return false;
  }

  const expected = Buffer.from(hashText, "base64url");

  const actual = (await scrypt(
    password,
    Buffer.from(saltText, "base64url"),
    expected.length,
  )) as Buffer;

  return (
    expected.length === actual.length &&
    timingSafeEqual(expected, actual)
  );
}

function loginKey(identifier: string) {
  return createHash("sha256")
    .update(identifier.trim().toLowerCase())
    .digest("hex");
}

export async function assertLoginAllowed(
  identifier: string,
) {
  const attempt = await findLoginAttempt(loginKey(identifier));

  if (
    attempt &&
    attempt.count >= 10 &&
    Date.now() - attempt.windowStartedAt.getTime() <
      15 * 60 * 1000
  ) {
    throw new ApiError(
      429,
      "Too many login attempts. Try again later.",
      "RATE_LIMITED",
    );
  }
}

export async function recordLoginFailure(
  identifier: string,
) {
  const key = loginKey(identifier);
  const now = new Date();

  const existing = await findLoginAttempt(key);

  if (
    existing &&
    now.getTime() - existing.windowStartedAt.getTime() >=
      15 * 60 * 1000
  ) {
    await updateLoginAttempt(key, { count: 1, windowStartedAt: now });
  } else {
    await upsertLoginAttempt(key, now);
  }
}

export async function clearLoginFailures(
  identifier: string,
) {
  await deleteLoginAttempt(loginKey(identifier));
}

export async function setSession(userId: string) {
  const token = randomBytes(32).toString("base64url");

  const expiresAt = new Date(
    Date.now() + MAX_AGE * 1000,
  );

  await createSessionRecord(tokenHash(token), userId, expiresAt);

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;

  if (token) {
    await deleteSession(tokenHash(token));
  }

  jar.delete(COOKIE);
}

export async function currentSessionTokenHash() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new ApiError(401, "Authentication required", "UNAUTHENTICATED");
  }
  return tokenHash(token);
}

export async function currentUser() {
  await connection();

  const token = (await cookies()).get(COOKIE)?.value;

  if (!token) {
    return null;
  }

  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return null;
  }

  let session;
  try {
    session = await findSession(tokenHash(token));
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code ?? "")
        : "";

    // Keep the token and connection string out of logs while preserving the
    // Prisma/Postgres reason needed to diagnose a Worker-only DB failure.
    console.error("Session lookup failed", {
      name: error instanceof Error ? error.name : "UnknownError",
      code,
      message: detail.slice(0, 500),
    });
    throw error;
  }

  if (
    !session ||
    session.expiresAt <= new Date() ||
    !session.user.isActive
  ) {
    return null;
  }

  return {
    id: session.user.id,
    role: session.user.role as Role,
  };
}

export async function requireUser(role?: Role) {
  const user = await currentUser();

  if (!user) {
    throw new ApiError(
      401,
      "Authentication required",
      "UNAUTHENTICATED",
    );
  }

  if (role && user.role !== role) {
    throw new ApiError(
      403,
      "Insufficient permissions",
      "FORBIDDEN",
    );
  }

  return user;
}
