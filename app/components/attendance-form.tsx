"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { CHECK_OUT_MOOD_OPTIONS } from "@/lib/check-out-mood";
import { useFeedback } from "./feedback";
import { LoadingSpinner } from "./loading-spinner";

type AttendanceFormProps = {
  action: "check-in" | "check-out";
  blockedMessage?: string;
  compact?: boolean;
};

// โลโก้เงินสด: ธนบัตรสีเขียว (ตกแต่ง — label ของ input อ่านชื่อฟิลด์อยู่แล้ว)
function CashLogo() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="2" y="8" width="28" height="16" rx="3" fill="#dcfce7" />
      <rect x="2" y="8" width="28" height="16" rx="3" stroke="#16a34a" strokeWidth="1.6" />
      <circle cx="16" cy="16" r="4.6" fill="#16a34a" />
      <text x="16" y="19.4" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#ffffff" fontFamily="inherit">฿</text>
    </svg>
  );
}

// โลโก้ TrueMoney: ใช้รูปที่ import ไว้ใน public/ (ตกแต่ง — label ของ input อ่านชื่อฟิลด์อยู่แล้ว)
function TrueMoneyLogo() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/TrueMoneyWallet-Icon.png"
      alt=""
      aria-hidden="true"
      width={26}
      height={26}
      className="flex-none rounded-full"
    />
  );
}

function photoInputSizeLabel(file?: File) {
  if (!file) return "—";
  const kilobytes = file.size / 1024;
  return kilobytes >= 1024
    ? `${(kilobytes / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(kilobytes))} KB`;
}

export default function AttendanceForm({
  action,
  blockedMessage,
  compact = false,
}: AttendanceFormProps) {
  const router = useRouter();
  const feedback = useFeedback();
  const [photoName, setPhotoName] = useState("");
  const [photoSize, setPhotoSize] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showMoodDialog, setShowMoodDialog] = useState(false);
  const [selectedMood, setSelectedMood] = useState<"GOOD" | "NEUTRAL" | "NOT_GOOD" | "" >("");
  const imageInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const isCheckIn = action === "check-in";

  if (blockedMessage) {
    return (
      <p
        role="status"
        className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
      >
        {blockedMessage}
      </p>
    );
  }

  async function submitAttendance(formData: FormData) {
    const cash = String(formData.get("cashAmount") ?? "").trim();
    const truemoney = String(formData.get("truemoneyAmount") ?? "").trim();
    if (!cash && !truemoney) {
      setError("กรุณากรอกเงินสดหรือ TrueMoney อย่างน้อยหนึ่งช่อง");
      setShowMoodDialog(false);
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/attendance/${action}`, {
        method: "POST",
        body: formData,
      });
      await response.json();

      if (!response.ok) {
        feedback.error("บันทึกเวลาไม่สำเร็จ", "กรุณาตรวจสอบข้อมูลแล้วลองอีกครั้ง");
        return;
      }

      feedback.success(isCheckIn ? "บันทึกเวลาเข้าแล้ว" : "บันทึกเวลาออกแล้ว");
      router.refresh();
    } catch {
      feedback.error("บันทึกเวลาไม่สำเร็จ", "เชื่อมต่อระบบไม่ได้ กรุณาตรวจสอบเครือข่ายแล้วลองอีกครั้ง");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (isCheckIn) {
      await submitAttendance(new FormData(event.currentTarget));
      return;
    }
    setShowMoodDialog(true);
  }

  async function confirmCheckOut() {
    if (!selectedMood || !formRef.current) return;
    const formData = new FormData(formRef.current);
    formData.set("mood", selectedMood);
    setShowMoodDialog(false);
    await submitAttendance(formData);
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className={compact ? "attendance-compact-form" : "mt-4 flex flex-col gap-4"}>
      <div className={compact ? "grid grid-cols-2 gap-3" : "grid gap-5 sm:grid-cols-2"}>
        <div className={compact ? "col-span-2" : ""}>
          <div className={compact ? "attendance-compact-photo-heading" : ""}>
            <span id={`${action}-photo-label`} className="field-label">
              {isCheckIn ? "ถ่ายรูปเข้างาน" : "ถ่ายรูปออกงาน"}
            </span>
            {compact && <span className="attendance-compact-required">จำเป็นต้องแนบ</span>}
          </div>
          {compact ? (
            <div className={`attendance-compact-photo${photoUrl ? " has-photo" : ""}`}>
              {photoUrl ? (
                <>
                  <span className="attendance-compact-preview-wrap">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photoUrl} alt="ตัวอย่างรูปที่แนบ" className="attendance-compact-preview" />
                    <span className="attendance-compact-photo-check" aria-label="แนบรูปแล้ว">✓</span>
                  </span>
                  <span className="attendance-compact-photo-copy">
                    <span className="attendance-compact-photo-ready">แนบรูปแล้ว · พร้อมยืนยัน</span>
                    <strong>{photoName}</strong>
                    <small>JPG / PNG · {photoSize}</small>
                  </span>
                  <span className="attendance-compact-photo-actions">
                    <button type="button" onClick={() => { if (imageInputRef.current) { imageInputRef.current.removeAttribute("capture"); imageInputRef.current.click(); } }}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14-5L4 8"/><path d="M4 4v4h4M4 13a8 8 0 0 0 14 5l2-2"/><path d="M20 20v-4h-4"/></svg>เปลี่ยนรูป</button>
                    <button type="button" className="remove" aria-label="ลบรูปที่แนบ" onClick={() => {
                      if (photoUrl) URL.revokeObjectURL(photoUrl);
                      setPhotoUrl(""); setPhotoName(""); setPhotoSize("");
                      if (imageInputRef.current) imageInputRef.current.value = "";
                    }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m5 4v6m4-6v6"/></svg></button>
                  </span>
                </>
              ) : (
                <>
                  <span className="attendance-compact-camera-icon"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h3l1.5-2h8L18 7h2a1 1 0 0 1 1 1v10H3V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="12.5" r="3.5"/></svg></span>
                  <span className="attendance-compact-photo-copy">
                    <strong>{isCheckIn ? "ถ่ายรูปหรือแนบรูปเข้างาน" : "ถ่ายรูปหรือแนบรูปออกงาน"}</strong>
                    <small>ต้องแนบรูปก่อนจึงจะยืนยัน{isCheckIn ? "เช็กอิน" : "เช็กเอาท์"}ได้</small>
                    <small>รองรับ JPG, PNG ไม่เกิน 10 MB</small>
                  </span>
                  <span className="attendance-compact-photo-actions">
                    <button type="button" className="take-photo" onClick={() => { if (imageInputRef.current) { imageInputRef.current.setAttribute("capture", "environment"); imageInputRef.current.click(); } }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h3l1.5-2h8L18 7h2a1 1 0 0 1 1 1v10H3V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="12.5" r="3.5"/></svg>ถ่ายรูป</button>
                    <button type="button" onClick={() => { if (imageInputRef.current) { imageInputRef.current.removeAttribute("capture"); imageInputRef.current.click(); } }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>เลือกจากเครื่อง</button>
                  </span>
                </>
              )}
            </div>
          ) : (
            <label htmlFor={`${action}-image`} aria-labelledby={`${action}-photo-label`} className="mt-1.5 flex min-h-[200px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] border-2 border-dashed border-[#b3c2d8] bg-[#f8fafd] px-4 py-6 text-center transition hover:border-[#1d63d8]">
              {photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoUrl} alt="ตัวอย่างรูปที่แนบ" className="max-h-40 rounded-lg object-contain" />
              ) : <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#1d63d8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="13" r="3.6" /></svg>}
              <span className="text-[15px] font-semibold">{photoName || (isCheckIn ? "ถ่ายรูปเข้างาน" : "ถ่ายรูปออกงาน")}</span>
              <span className="muted text-[13px]">ต้องแนบรูปก่อนยืนยัน</span>
            </label>
          )}
          <input
            ref={imageInputRef}
            id={`${action}-image`}
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              setPhotoName(file?.name ?? "");
              setPhotoSize(photoInputSizeLabel(file));
              setPhotoUrl((prev) => {
                if (prev) URL.revokeObjectURL(prev);
                return file ? URL.createObjectURL(file) : "";
              });
            }}
          />
        </div>

        <div className={compact ? "contents" : "flex flex-col gap-4"}>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${action}-cashAmount`} className="field-label">
              {isCheckIn ? "เงินสดที่นำเข้า (บาท)" : "เงินสดคงเหลือ (บาท)"}
            </label>
            <div className={compact ? "attendance-compact-money" : "flex h-[52px] items-center gap-2.5 rounded-xl border border-[#c3cfe0] bg-white px-3.5"}>
              <span aria-hidden="true" className="flex flex-none items-center">
                {compact ? <span className="text-sm">฿</span> : <CashLogo />}
              </span>
              <input
                id={`${action}-cashAmount`}
                name="cashAmount"
                type="text"
                inputMode="decimal"
                maxLength={12}
                placeholder="0.00"
                className={compact ? "attendance-compact-money-input" : "w-full min-w-0 border-none bg-transparent text-lg font-semibold outline-none"}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${action}-truemoneyAmount`} className="field-label">
              {isCheckIn ? "TrueMoney ที่นำเข้า (บาท)" : "TrueMoney คงเหลือ (บาท)"}
            </label>
            <div className={compact ? "attendance-compact-money" : "flex h-[52px] items-center gap-2.5 rounded-xl border border-[#c3cfe0] bg-white px-3.5"}>
              <span aria-hidden="true" className="flex flex-none items-center">
                {compact ? <span className="text-sm">฿</span> : <TrueMoneyLogo />}
              </span>
              <input
                id={`${action}-truemoneyAmount`}
                name="truemoneyAmount"
                type="text"
                inputMode="decimal"
                maxLength={12}
                placeholder="0.00"
                className={compact ? "attendance-compact-money-input" : "w-full min-w-0 border-none bg-transparent text-lg font-semibold outline-none"}
              />
            </div>
          </div>
        </div>
      </div>

      <div className={compact ? "attendance-compact-note" : "flex flex-col gap-1.5"}>
        <label htmlFor={`${action}-note`} className="field-label">
          หมายเหตุ <span className="field-hint">(ไม่บังคับ)</span>
        </label>
        <input
          id={`${action}-note`}
          name="note"
          type="text"
          maxLength={1000}
          placeholder="พิมพ์ข้อความ"
          className={compact ? "input attendance-compact-note-input" : "input"}
        />
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting || (compact && !photoName)}
        className={compact ? "btn btn-primary attendance-compact-submit" : "btn btn-primary btn-submit w-full"}
      >
        {!compact && <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
        {isSubmitting
          ? <><LoadingSpinner size={18} hideText label="กำลังบันทึกเวลา" />กำลังบันทึก…</>
          : isCheckIn
            ? "ยืนยันเช็กอิน"
            : "ยืนยันเช็กเอาท์"}
      </button>
      {showMoodDialog && (
        <div className="checkout-mood-backdrop">
          <section className="checkout-mood-dialog" role="dialog" aria-modal="true" aria-labelledby="checkout-mood-title" aria-describedby="checkout-mood-description">
            <button type="button" className="checkout-mood-close" aria-label="กลับไปแก้ไขข้อมูลเช็กเอาท์" onClick={() => setShowMoodDialog(false)}>×</button>
            <h2 id="checkout-mood-title">วันนี้ทำงานรู้สึกอย่างไร</h2>
            <p id="checkout-mood-description">เลือกได้ 1 อย่าง · เจ้าหน้าที่ศูนย์การเรียนเป็นผู้เห็นคำตอบ</p>
            <div className="checkout-mood-options" role="radiogroup" aria-label="อารมณ์หลังทำงาน">
              {CHECK_OUT_MOOD_OPTIONS.map((mood) => (
                <button
                  key={mood.value}
                  type="button"
                  role="radio"
                  aria-checked={selectedMood === mood.value}
                  className={`checkout-mood-option mood-${mood.value.toLowerCase()}${selectedMood === mood.value ? " selected" : ""}`}
                  onClick={() => setSelectedMood(mood.value)}
                >
                  <span className="checkout-mood-face" aria-hidden="true">{mood.emoji}</span>
                  <strong>{mood.label}</strong>
                </button>
              ))}
            </div>
            <button type="button" className="checkout-mood-confirm" disabled={!selectedMood || isSubmitting} onClick={confirmCheckOut}>
              {isSubmitting ? "กำลังบันทึก…" : "ยืนยันเช็กเอาท์"}
            </button>
          </section>
        </div>
      )}
    </form>
  );
}
