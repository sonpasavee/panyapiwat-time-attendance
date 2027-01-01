"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import LogoutButton from "./logout-button";

export default function MobileAccountMenu({ name, roleLabel }: { name: string; roleLabel: string }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return <div className="mobile-account" ref={rootRef}>
    <button ref={triggerRef} type="button" className="mobile-account-trigger" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(value => !value)}>บัญชี</button>
    {open ? <div className="mobile-account-menu" role="menu">
      <div className="mobile-account-identity"><strong>{name}</strong>{roleLabel ? <span>{roleLabel}</span> : null}</div>
      <Link role="menuitem" href="/account/password" onClick={() => setOpen(false)}>เปลี่ยนรหัสผ่าน</Link>
      <div role="none"><LogoutButton compact /></div>
    </div> : null}
  </div>;
}
