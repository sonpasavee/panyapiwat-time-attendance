
import { ApiError } from "@/lib/api";

import {
  verifyPassword,
  setSession,
  assertLoginAllowed,
  recordLoginFailure,
  clearLoginFailures,
  clearSession,
  hashPassword,
} from "@/lib/auth";
import {
  findLoginUser,
  findUserPassword,
  updatePasswordAndManageSessions,
} from "@/repositories/user.repository";

// ========================================
// Login User
// ========================================

export async function loginUser(username: string, password: string) {
  // ตรวจสอบว่าบัญชีนี้ถูกจำกัดการเข้าสู่ระบบหรือไม่
  await assertLoginAllowed(username);

  const user = await findLoginUser(username);

  // ตรวจสอบรหัสผ่าน โดยใช้ dummy hash เมื่อไม่พบผู้ใช้
  // เพื่อลดความแตกต่างของเวลาในการตอบกลับ
  const valid = user
    ? await verifyPassword(password, user.passwordHash)
    : await verifyPassword(
        password,
        "scrypt$MDEyMzQ1Njc4OWFiY2RlZg$" + "A".repeat(86),
      );

  if (!user || !valid) {
    console.warn("Login rejected", {
      userFound: Boolean(user),
      hashType: user?.passwordHash
        ? user.passwordHash.split("$").slice(0, 2).join("$")
        : null,
    });
    await recordLoginFailure(username);

    throw new ApiError(
      401,
      "Invalid username or password",
      "INVALID_CREDENTIALS",
    );
  }

  // เข้าสู่ระบบสำเร็จ
  await clearLoginFailures(username);
  await setSession(user.id);

  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    role: user.role,
  };
}

// ========================================
// Logout User
// ========================================

export function logoutUser() {
  return clearSession();
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  sessionAction: "KEEP_CURRENT" | "REVOKE_ALL",
  currentTokenHash: string,
) {
  const user = await findUserPassword(userId);

  if (!user) {
    throw new ApiError(404, "ไม่พบบัญชีผู้ใช้", "NOT_FOUND");
  }

  const isValid = await verifyPassword(currentPassword, user.passwordHash);

  if (!isValid) {
    throw new ApiError(
      401,
      "รหัสผ่านปัจจุบันไม่ถูกต้อง",
      "INVALID_CURRENT_PASSWORD",
    );
  }

  const newPasswordHash = await hashPassword(newPassword);

  const revokedSessions = await updatePasswordAndManageSessions(
    userId,
    newPasswordHash,
    sessionAction,
    currentTokenHash,
  );

  return {
    success: true,
    sessionAction,
    revokedSessions: revokedSessions.map((session) => ({
      createdAt: session.createdAt.toISOString(),
    })),
  };
}
