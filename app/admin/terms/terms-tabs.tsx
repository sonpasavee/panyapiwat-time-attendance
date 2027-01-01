"use client";

import { useState, type ReactNode } from "react";

export default function TermsTabs({
  settings,
  enrollment,
}: {
  settings: ReactNode;
  enrollment: ReactNode;
}) {
  const [activeTab, setActiveTab] = useState<"settings" | "enrollment">("settings");

  return (
    <div className="terms-tabs">
      <div className="terms-tab-list" role="tablist" aria-label="การจัดการภาคเรียน">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "settings"}
          aria-controls="terms-settings-panel"
          className={activeTab === "settings" ? "terms-tab active" : "terms-tab"}
          onClick={() => setActiveTab("settings")}
        >
          1. ตั้งวันที่เทอม
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "enrollment"}
          aria-controls="terms-enrollment-panel"
          className={activeTab === "enrollment" ? "terms-tab active" : "terms-tab"}
          onClick={() => setActiveTab("enrollment")}
        >
          2. เพิ่มนักศึกษาเข้าเทอม
        </button>
      </div>
      {activeTab === "settings" ? (
        <div id="terms-settings-panel" role="tabpanel" aria-label="ตั้งวันที่">
          {settings}
        </div>
      ) : (
        <div id="terms-enrollment-panel" role="tabpanel" aria-label="เพิ่มนักศึกษาเข้าเทอม">
          {enrollment}
        </div>
      )}
    </div>
  );
}
