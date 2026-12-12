"use client";

import Link from "next/link";
import { useState } from "react";

export type DashboardAttendance = {
  id: string;
  date: string;
  detail: string;
  status: "ครบ" | "ไม่ได้เช็กเอาท์" | "กำลังทำงาน";
};

export type DashboardLeave = {
  id: string;
  title: string;
  date: string;
  status: string;
};

export default function DashboardActivity({
  attendance,
  leaves,
}: {
  attendance: DashboardAttendance[];
  leaves: DashboardLeave[];
}) {
  const [tab, setTab] = useState<"attendance" | "leave">("attendance");

  return (
    <section className="student-activity card" aria-label="ประวัติล่าสุด">
      <div className="student-activity-tabs" role="tablist" aria-label="เลือกประวัติ">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "attendance"}
          className={tab === "attendance" ? "active" : ""}
          onClick={() => setTab("attendance")}
        >
          ประวัติล่าสุด
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "leave"}
          className={tab === "leave" ? "active" : ""}
          onClick={() => setTab("leave")}
        >
          การลา
        </button>
      </div>
      {tab === "attendance" ? (
        <>
          <ul className="student-activity-list" role="tabpanel">
            {attendance.length ? attendance.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.date}</strong>
                  <span>{item.detail}</span>
                </div>
                <small className={item.status === "ครบ" ? "complete" : "incomplete"}>
                  {item.status}
                </small>
              </li>
            )) : <li className="student-activity-empty">ยังไม่มีประวัติการลงเวลา</li>}
          </ul>
          <Link className="student-activity-more" href="/student/attendance">ดูประวัติทั้งหมด →</Link>
        </>
      ) : (
        <>
          <ul className="student-activity-list" role="tabpanel">
            {leaves.length ? leaves.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.date}</span>
                </div>
                <small className="leave">{item.status}</small>
              </li>
            )) : <li className="student-activity-empty">ยังไม่มีประวัติการลา</li>}
          </ul>
          <Link className="student-activity-more" href="/student/leaves">ดูประวัติการลาทั้งหมด →</Link>
        </>
      )}
    </section>
  );
}
