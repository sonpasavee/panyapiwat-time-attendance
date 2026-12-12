import { redirect } from "next/navigation";

import { currentUser } from "@/lib/auth";
import LoginForm from "../components/login-form";
import "./login.css";

export const instant = false;

export default async function LoginPage() {
  const user = await currentUser();
  if (user?.role === "ADMIN") redirect("/admin");
  if (user?.role === "STUDENT") redirect("/student");

  return (
    <main className="login-page">
      <div className="login-content">
        <header className="login-brand">
          <span className="login-brand-icon" aria-hidden="true">
            <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="8.5" />
              <path d="M12 7v5l3 2" />
            </svg>
          </span>
          <h1>ศูนย์การเรียนปัญญาภิวัฒน์ ขอนแก่น</h1>
          <p>ระบบฝึกอาชีพ</p>
        </header>

        <section className="login-card" aria-labelledby="login-title">
          <div className="login-card-heading">
            <h2 id="login-title">เข้าสู่ระบบ</h2>
            <p>ใช้ชื่อผู้ใช้และรหัสผ่านที่ผู้ดูแลระบบให้ไว้</p>
          </div>
          <LoginForm />
          <p className="login-help">ลืมรหัสผ่าน? ติดต่อผู้ดูแลระบบของศูนย์เพื่อรีเซ็ตได้</p>
        </section>
      </div>
    </main>
  );
}
