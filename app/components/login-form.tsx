"use client";

import { useRouter } from "next/navigation";
import { useFeedback } from "./feedback";
import { LoadingSpinner } from "./loading-spinner";
import { useEffect, useState, type FormEvent } from "react";

export default function LoginForm() {
  const router = useRouter();
  const feedback = useFeedback();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/users/me", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const result = (await response.json()) as {
          user?: { role?: "ADMIN" | "STUDENT" };
        };
        if (result.user?.role === "ADMIN") router.replace("/admin");
        if (result.user?.role === "STUDENT") router.replace("/student");
      })
      .catch(() => {
        // A 401 or a transient check failure leaves the login form usable.
      });

    return () => controller.abort();
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json();

      if (!response.ok) {
        setError(
          response.status === 401
            ? "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง กรุณาลองอีกครั้ง"
            : "เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง",
        );
        feedback.error("เข้าสู่ระบบไม่สำเร็จ", "กรุณาตรวจสอบชื่อผู้ใช้และรหัสผ่าน");
        return;
      }

      router.replace(result.user?.role === "ADMIN" ? "/admin" : "/student");
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อระบบได้ กรุณาตรวจสอบเครือข่ายแล้วลองอีกครั้ง");
      feedback.error("เข้าสู่ระบบไม่สำเร็จ", "เชื่อมต่อระบบไม่ได้ กรุณาตรวจสอบเครือข่ายแล้วลองอีกครั้ง");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="login-form" onSubmit={handleSubmit}>
      <div className="login-field">
        <label htmlFor="username">ชื่อผู้ใช้</label>
        <div className="login-input-wrap">
          <svg className="login-input-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg>
          <input
            id="username"
            name="username"
            type="text"
            autoComplete="username"
            required
            maxLength={80}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="กรอกชื่อผู้ใช้"
          />
        </div>
      </div>

      <div className="login-field">
        <label htmlFor="password">รหัสผ่าน</label>
        <div className="login-input-wrap">
          <svg className="login-input-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="กรอกรหัสผ่าน"
          />
          <button
            type="button"
            className="login-password-toggle"
            aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((visible) => !visible)}
          >
            {showPassword ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5 0 8.5 4.5 9.5 7-.4 1-1.2 2-2.2 2.9M6.2 6.2C3.9 7.7 2.7 10 2.5 12c.4 1 1.2 2 2.2 2.9A10.8 10.8 0 0 0 12 19c1 0 1.9-.2 2.8-.5"/></svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"/><circle cx="12" cy="12" r="3"/></svg>
            )}
          </button>
        </div>
      </div>

      {error && <p role="alert" className="login-error">{error}</p>}

      <button type="submit" disabled={isSubmitting} className="login-submit">
        {isSubmitting ? <><LoadingSpinner size={18} hideText label="กำลังเข้าสู่ระบบ" />กำลังเข้าสู่ระบบ…</> : "เข้าสู่ระบบ"}
      </button>
    </form>
  );
}
