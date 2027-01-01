import { cache } from "react";
import Link from "next/link";
import MobileAccountMenu from "./mobile-account-menu";

import { currentUser } from "@/lib/auth";
import { getUserProfile } from "@/services/user.service";

// อ่าน session + โปรไฟล์สำหรับ sidebar (dedupe ภายใน render เดียวกัน)
const getShellUser = cache(async () => {
  const session = await currentUser();
  if (!session) return null;
  try {
    const profile = await getUserProfile(session.id);
    return {
      name: `${profile.firstName} ${profile.lastName}`,
      roleLabel:
        session.role === "ADMIN" ? "เจ้าหน้าที่ศูนย์การเรียน" : "ผู้ฝึกอาชีพ",
    };
  } catch {
    return null;
  }
});

function AvatarIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
  );
}

// ข้อมูลผู้ใช้ในแถบหัว — ใช้ใน <Suspense> เท่านั้น
export async function SidebarUserCard() {
  const user = await getShellUser();
  return (
    <div className="shell-user-card">
      <div
        aria-hidden="true"
        className="shell-user-avatar flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#dbe8ff] text-[#1750b8]"
      >
        <AvatarIcon />
      </div>
      <div className="shell-user-details">
        <span className="shell-user-name text-sm font-semibold">
          {user?.name ?? "–"}
        </span>
        <span className="shell-user-separator" aria-hidden="true">·</span>
        <span className="shell-user-role">{user?.roleLabel ?? ""}</span>
        <span className="shell-user-separator" aria-hidden="true">·</span>
        <Link href="/account/password" className="shell-user-password text-xs font-semibold text-[#1750b8] hover:underline">
          เปลี่ยนรหัสผ่าน
        </Link>
      </div>
    </div>
  );
}

export async function MobileAccountMenuCard() {
  const user = await getShellUser();
  return <MobileAccountMenu name={user?.name ?? "–"} roleLabel={user?.roleLabel ?? ""} />;
}

export function SidebarUserCardFallback() {
  return (
    <div aria-hidden="true" className="shell-user-card shell-user-card-fallback animate-pulse">
      <div className="h-11 w-11 shrink-0 rounded-full bg-[#e3e9f2]" />
      <div className="h-3.5 w-40 rounded bg-[#e3e9f2]" />
    </div>
  );
}

export function MobileAccountMenuFallback() {
  return <div aria-hidden="true" className="mobile-account-fallback" />;
}
