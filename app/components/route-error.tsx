"use client";

import { useTransition } from "react";
import { LoadingSpinner } from "./loading-spinner";

export default function RouteError({ reset }: { reset: () => void }) {
  const [pending, startTransition] = useTransition();
  return <main className="route-load-error" role="alert">
    <p>โหลดข้อมูลไม่สำเร็จ กรุณาลองอีกครั้ง</p>
    <button type="button" disabled={pending} onClick={() => startTransition(() => reset())}>
      {pending ? <><LoadingSpinner size={18} hideText label="กำลังลองอีกครั้ง" />กำลังโหลดข้อมูล...</> : "ลองอีกครั้ง"}
    </button>
  </main>;
}
