"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { LoadingSpinner } from "./loading-spinner";

type Notice = { id: number; kind: "success" | "error"; title: string; detail?: string };
type FeedbackApi = { success: (title: string, detail?: string) => void; error: (title: string, detail?: string) => void };
const FeedbackContext = createContext<FeedbackApi | null>(null);
let nextId = 0;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const remove = useCallback((id: number) => setNotices(current => current.filter(item => item.id !== id)), []);
  const push = useCallback((kind: Notice["kind"], title: string, detail?: string) => {
    const id = ++nextId;
    setNotices(current => [...current, { id, kind, title, detail }].slice(-3));
    if (kind === "success") setTimeout(() => remove(id), 4000);
  }, [remove]);
  const api = useMemo(() => ({
    success: (title: string, detail?: string) => push("success", title, detail),
    error: (title: string, detail?: string) => push("error", title, detail),
  }), [push]);

  return <FeedbackContext.Provider value={api}>
    {children}
    <div className="app-toasts" aria-label="การแจ้งเตือน" aria-live="polite">
      {notices.map(item => <section className={`app-toast ${item.kind}`} key={item.id} role="status">
        <span className="app-toast-icon" aria-hidden="true">{item.kind === "success" ? "✓" : "!"}</span>
        <div className="app-toast-copy"><strong>{item.title}</strong>{item.detail ? <span>{item.detail}</span> : null}</div>
        <button type="button" className="app-toast-close" aria-label="ปิดการแจ้งเตือน" onClick={() => remove(item.id)}>×</button>
      </section>)}
    </div>
  </FeedbackContext.Provider>;
}

export function useFeedback() {
  const value = useContext(FeedbackContext);
  if (!value) throw new Error("useFeedback must be used within FeedbackProvider");
  return value;
}

export function ConfirmDialog({ open, title, description, confirmLabel, onCancel, onConfirm, busy = false }: {
  open: boolean; title: string; description: string; confirmLabel: string;
  onCancel: () => void; onConfirm: () => void; busy?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape" && !busy) onCancel(); }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);
  if (!open) return null;
  return <div className="app-confirm-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
    <section className="app-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="app-confirm-title" aria-describedby="app-confirm-description">
      <span className="app-confirm-icon" aria-hidden="true">!</span>
      <h2 id="app-confirm-title">{title}</h2>
      <p id="app-confirm-description">{description}</p>
      <footer><button type="button" className="app-confirm-cancel" autoFocus disabled={busy} onClick={onCancel}>ยกเลิก</button>
        <button type="button" className="app-confirm-primary" disabled={busy} onClick={onConfirm}>{busy ? <LoadingSpinner size={18} hideText label="กำลังดำเนินการ" /> : null}{confirmLabel}</button></footer>
    </section>
  </div>;
}
