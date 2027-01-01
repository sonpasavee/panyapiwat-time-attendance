"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Pager from "../../components/pager";
import { LoadingSpinner } from "../../components/loading-spinner";
import { useFeedback } from "../../components/feedback";
import Modal from "../../components/modal";

export type ManagerUser = {
  id: string;
  firstName: string;
  lastName: string;
  studentId: string | null;
  employeeCode: string | null;
  shopCode: string | null;
  programLevel?: string | null;
  yearLevel?: number | null;
  section?: string | null;
  academicYear?: number | null;
  semester?: number | null;
  role: "ADMIN" | "STUDENT";
  isActive: boolean;
};

type Stats = {
  total: number;
  students: number;
  admins: number;
  active: number;
};

type EnrollmentCounts = {
  currentTerm: number;
  noEnrollment: number;
};

type Filters = {
  q: string;
  role: "" | "STUDENT" | "ADMIN";
  shopCode: string;
  academicTermId: string;
  enrollmentView: "CURRENT_TERM" | "NO_ENROLLMENT";
  gradeLevel: string;
  section: string;
};

type TermOption = { id: string; academicYear: number; semester: number };
type ClassGroupOption = { yearLevel: number; section: string };
type MoodStats = {
  checkedOutCount: number;
  answeredCount: number;
  counts: { good: number; neutral: number; notGood: number };
  recent: Array<{
    workDate: string;
    checkOutAt: string | null;
    checkOutMood: "GOOD" | "NEUTRAL" | "NOT_GOOD" | null;
  }>;
};

const AVATAR_TONES = ["blue", "green", "yellow", "pink", "lavender"] as const;

function avatarTone(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash + id.charCodeAt(i)) % 997;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

function fullNameOf(user: Pick<ManagerUser, "firstName" | "lastName">) {
  return `${user.firstName} ${user.lastName}`.trim();
}

function splitFullName(value: string): [string, string] {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return ["", ""];
  if (parts.length === 1) return [parts[0], "-"];
  return [parts[0], parts.slice(1).join(" ")];
}

function nextAcademicTerm(academicYear: number, semester: number) {
  return semester === 1
    ? { academicYear, semester: 2 }
    : { academicYear: academicYear + 1, semester: 1 };
}

async function readApiError(response: Response, fallback: string) {
  try {
    await response.json();
    return fallback;
  } catch {
    return fallback;
  }
}

function PersonIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5 19c1.2-3.2 3.9-5 7-5s5.8 1.8 7 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function GradIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 4 2.5 8.5 12 13l7.5-3.6V14"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M6.5 11.5V15c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3v-3.5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M19.5 8.5V14"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 3 19 6v5c0 4.6-2.9 8-7 10-4.1-2-7-5.4-7-10V6l7-3Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CardIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="3.5"
        y="5.5"
        width="17"
        height="13"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path d="M3.5 10h17" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M7 14.5h4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="m5 12.5 4.5 4.5L19 7.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" />
      <path
        d="m16 16 4.5 4.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 20h4l11-11-4-4L4 16v4Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="m13.5 6.5 4 4" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function formatMoodDate(value: string) {
  return new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric" })
    .format(new Date(`${value.slice(0, 10)}T00:00:00Z`));
}

function MoodStatsView({ stats }: { stats: MoodStats }) {
  const answered = stats.answeredCount;
  const percentage = (count: number) => answered ? Math.round((count / answered) * 100) : 0;
  const cards = [
    { key: "good", label: "ดี", emoji: "😊", count: stats.counts.good, tone: "good" },
    { key: "neutral", label: "เฉย ๆ", emoji: "😐", count: stats.counts.neutral, tone: "neutral" },
    { key: "notGood", label: "ไม่ค่อยดี", emoji: "😕", count: stats.counts.notGood, tone: "not-good" },
  ];
  const moodLabel = (mood: MoodStats["recent"][number]["checkOutMood"]) =>
    mood === "GOOD" ? "ดี" : mood === "NEUTRAL" ? "เฉย ๆ" : mood === "NOT_GOOD" ? "ไม่ค่อยดี" : "ไม่ได้ตอบ";
  return (
    <>
      <p className="users-mood-answer-count">ตอบ {answered} จาก {stats.checkedOutCount} ครั้ง</p>
      {answered === 0 ? <p className="users-mood-empty">ยังไม่มีข้อมูลอารมณ์</p> : (
        <>
          <div className="users-mood-cards">
            {cards.map((card) => <div key={card.key} className={`users-mood-card users-mood-card--${card.tone}`}>
              <strong>{card.emoji} {card.label}</strong>
              <span><b>{card.count}</b> ครั้ง · {percentage(card.count)}%</span>
            </div>)}
          </div>
          <div className="users-mood-bar" aria-label="สัดส่วนอารมณ์">
            {cards.map((card) => <span key={card.key} className={`users-mood-bar-segment users-mood-bar-segment--${card.tone}`} style={{ width: `${percentage(card.count)}%` }} />)}
          </div>
        </>
      )}
      {stats.checkedOutCount > 0 ? <div className="users-mood-recent">
        <h4>5 ครั้งล่าสุด</h4>
        {stats.recent.map((item) => <div className="users-mood-recent-row" key={`${item.workDate}-${item.checkOutAt}`}>
          <span>{formatMoodDate(item.workDate)}</span>
          <strong data-mood={item.checkOutMood ?? "NONE"}>{moodLabel(item.checkOutMood)}</strong>
        </div>)}
      </div> : null}
    </>
  );
}

function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className="users-switch"
      onClick={() => onChange(!checked)}
    >
      <span className="users-switch-track" aria-hidden="true">
        <span className="users-switch-thumb" />
      </span>
    </button>
  );
}

export default function UsersManager({
  initialUsers,
  initialTotal,
  enrollmentCounts,
  initialStats,
  initialFilters,
  shopOptions,
  classGroupOptions,
  termOptions,
  rawParams,
  page,
  totalPages,
}: {
  initialUsers: ManagerUser[];
  initialTotal: number;
  enrollmentCounts: EnrollmentCounts;
  initialStats: Stats;
  initialFilters: Filters;
  shopOptions: string[];
  classGroupOptions: ClassGroupOption[];
  termOptions: TermOption[];
  rawParams: Record<string, string>;
  page: number;
  totalPages: number;
}) {
  const router = useRouter();
  const feedback = useFeedback();
  const [isPending, startTransition] = useTransition();
  const [users, setUsers] = useState(initialUsers);
  const [stats, setStats] = useState(initialStats);
  const [q, setQ] = useState(initialFilters.q);
  const lastRoutedQuery = useRef(initialFilters.q);
  const [shopCode, setShopCode] = useState(initialFilters.shopCode);
  const [role, setRole] = useState<Filters["role"]>(initialFilters.role);
  const [academicTermId, setAcademicTermId] = useState(initialFilters.academicTermId);
  const [enrollmentView, setEnrollmentView] = useState(initialFilters.enrollmentView);
  const [gradeLevel, setGradeLevel] = useState(initialFilters.gradeLevel);
  const [section, setSection] = useState(initialFilters.section);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [tableError, setTableError] = useState<string | null>(null);
  const [pendingToggle, setPendingToggle] = useState<string | null>(null);
  const [studentDetail, setStudentDetail] = useState<ManagerUser | null>(null);
  const [moodStats, setMoodStats] = useState<MoodStats | null>(null);
  const [moodStatsError, setMoodStatsError] = useState<string | null>(null);
  const [moodStatsRetry, setMoodStatsRetry] = useState(0);

  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ManagerUser | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletedNotice, setDeletedNotice] = useState<string | null>(null);

  // ฟอร์มในโมดัล
  const [formName, setFormName] = useState("");
  const [formStudentId, setFormStudentId] = useState("");
  const [formEmployeeCode, setFormEmployeeCode] = useState("");
  const [formShopCode, setFormShopCode] = useState("");
  const [formProgramLevel, setFormProgramLevel] = useState("ปวช.");
  const [formYearLevel, setFormYearLevel] = useState("1");
  const [formSection, setFormSection] = useState("A");
  const [formAcademicYear, setFormAcademicYear] = useState(String(new Date().getFullYear() + 543));
  const [formSemester, setFormSemester] = useState("1");
  const [newAcademicYear, setNewAcademicYear] = useState(String(new Date().getFullYear() + 543));
  const [newSemester, setNewSemester] = useState("1");
  const [editEnrollmentMode, setEditEnrollmentMode] = useState<"current" | "new">("current");
  const [formRole, setFormRole] = useState<"STUDENT" | "ADMIN">("STUDENT");
  const [formActive, setFormActive] = useState(true);

  function openStudentDetail(user: ManagerUser) {
    setStudentDetail(user);
    setMoodStats(null);
    setMoodStatsError(null);
  }

  function closeStudentDetail() {
    setStudentDetail(null);
    setMoodStats(null);
    setMoodStatsError(null);
  }

  useEffect(() => {
    if (!studentDetail) return;
    let cancelled = false;
    fetch(`/api/admin/users/${studentDetail.id}/mood-stats?academicTermId=${encodeURIComponent(academicTermId)}`)
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error("โหลดสถิติอารมณ์ไม่สำเร็จ");
        if (!cancelled) setMoodStats(body as MoodStats);
      })
      .catch(() => {
        if (!cancelled) setMoodStatsError("โหลดสถิติอารมณ์ไม่สำเร็จ กรุณาลองอีกครั้ง");
      });
    return () => { cancelled = true; };
  }, [studentDetail, academicTermId, moodStatsRetry]);

  useEffect(() => {
    if (!deletedNotice) return;
    const timeout = window.setTimeout(() => setDeletedNotice(null), 4000);
    return () => window.clearTimeout(timeout);
  }, [deletedNotice]);

  function openAdd() {
    setModalError(null);
    setTempPassword(null);
    setConfirmingDelete(false);
    setConfirmingReset(false);
    setDeleteConfirmText("");
    setEditEnrollmentMode("current");
    setFormName("");
    setFormStudentId("");
    setFormEmployeeCode("");
    setFormShopCode("");
    setFormProgramLevel("ปวช.");
    setFormYearLevel("1");
    setFormSection("A");
    setFormAcademicYear(String(new Date().getFullYear() + 543));
    setFormSemester("1");
    setFormRole("STUDENT");
    setFormActive(true);
    setDeletedNotice(null);
    setEditing(null);
    setAdding(true);
  }

  function openEdit(user: ManagerUser) {
    setModalError(null);
    setTempPassword(null);
    setConfirmingDelete(false);
    setConfirmingReset(false);
    setDeleteConfirmText("");
    setFormName(fullNameOf(user));
    setFormStudentId(user.studentId ?? "");
    setFormEmployeeCode(user.employeeCode ?? "");
    setFormShopCode(user.shopCode ?? "");
    setFormProgramLevel(user.programLevel ?? "ปวช.");
    setFormYearLevel(String(user.yearLevel ?? 1));
    setFormSection(user.section ?? "A");
    setFormAcademicYear(String(user.academicYear ?? new Date().getFullYear() + 543));
    setFormSemester(String(user.semester ?? 1));
    const nextTerm = nextAcademicTerm(
      user.academicYear ?? new Date().getFullYear() + 543,
      user.semester ?? 1,
    );
    setNewAcademicYear(String(nextTerm.academicYear));
    setNewSemester(String(nextTerm.semester));
    setEditEnrollmentMode("current");
    setFormRole(user.role);
    setFormActive(user.isActive);
    setAdding(false);
    setEditing(user);
  }

  function closeModal() {
    setAdding(false);
    setEditing(null);
    setModalError(null);
    setConfirmingDelete(false);
    setConfirmingReset(false);
    setDeleteConfirmText("");
    setTempPassword(null);
  }

  function navigateWithFilters(next: Partial<Filters> & { academicTermId?: string }) {
    const params = new URLSearchParams();
    const qValue = next.q ?? q;
    const roleValue = next.role ?? role;
    const shopValue = next.shopCode ?? shopCode;
    const gradeValue = next.gradeLevel ?? gradeLevel;
    const sectionValue = next.section ?? section;
    const enrollmentViewValue = next.enrollmentView ?? enrollmentView;
    if (qValue.trim()) params.set("q", qValue.trim());
    if (roleValue) params.set("role", roleValue);
    if (shopValue.trim()) params.set("shopCode", shopValue.trim());
    if (gradeValue) params.set("gradeLevel", gradeValue);
    if (sectionValue) params.set("section", sectionValue);
    const termId = next.academicTermId ?? academicTermId;
    if (termId) params.set("academicTermId", termId);
    if (enrollmentViewValue !== "CURRENT_TERM") {
      params.set("enrollmentView", enrollmentViewValue);
    }
    const query = params.toString();
    startTransition(() => {
      router.push(query ? `/admin/users?${query}` : "/admin/users");
    });
  }

  useEffect(() => {
    if (q === lastRoutedQuery.current) return;
    const timeout = window.setTimeout(() => {
      lastRoutedQuery.current = q;
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (role) params.set("role", role);
      if (shopCode.trim()) params.set("shopCode", shopCode.trim());
      if (gradeLevel) params.set("gradeLevel", gradeLevel);
      if (section) params.set("section", section);
      if (academicTermId) params.set("academicTermId", academicTermId);
      if (enrollmentView !== "CURRENT_TERM") params.set("enrollmentView", enrollmentView);
      const query = params.toString();
      startTransition(() => {
        router.push(query ? `/admin/users?${query}` : "/admin/users");
      });
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [q, role, shopCode, gradeLevel, section, academicTermId, enrollmentView, router]);

  async function toggleActive(user: ManagerUser, next: boolean) {
    setTableError(null);
    setPendingToggle(user.id);
    setUsers((current) =>
      current.map((item) =>
        item.id === user.id ? { ...item, isActive: next } : item,
      ),
    );
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: next }),
      });
      if (!response.ok)
        throw new Error(await readApiError(response, "บันทึกสถานะไม่สำเร็จ"));
      setStats((current) => ({
        ...current,
        active: current.active + (next ? 1 : -1),
      }));
      feedback.success(next ? "เปิดใช้งานบัญชีแล้ว" : "ปิดใช้งานบัญชีแล้ว");
    } catch {
      setUsers((current) =>
        current.map((item) =>
          item.id === user.id ? { ...item, isActive: user.isActive } : item,
        ),
      );
      setTableError("บันทึกสถานะไม่สำเร็จ กรุณาตรวจสอบเครือข่ายแล้วลองอีกครั้ง");
      feedback.error("บันทึกสถานะไม่สำเร็จ", "กรุณาลองอีกครั้ง");
    } finally {
      setPendingToggle(null);
    }
  }

  async function saveAdd() {
    const [firstName, lastName] = splitFullName(formName);
    if (!firstName) {
      setModalError("กรุณากรอกชื่อ-นามสกุล");
      return;
    }
    setSaving(true);
    setModalError(null);
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          studentId: formStudentId.trim() || null,
          employeeCode: formEmployeeCode.trim() || null,
          branchName: formShopCode.trim() || null,
          programLevel: formProgramLevel.trim() || null,
          yearLevel: Number(formYearLevel),
          section: formSection.trim() || null,
          academicYear: Number(formAcademicYear),
          semester: Number(formSemester),
          role: formRole,
          isActive: formActive,
        }),
      });
      if (!response.ok)
        throw new Error(await readApiError(response, "เพิ่มนักศึกษาไม่สำเร็จ"));
      const body = (await response.json()) as { user: ManagerUser };
      if (enrollmentView === "CURRENT_TERM") {
        setUsers((current) => [body.user, ...current]);
      }
      setStats((current) => ({
        total: current.total + 1,
        students: current.students + (body.user.role === "STUDENT" ? 1 : 0),
        admins: current.admins + (body.user.role === "ADMIN" ? 1 : 0),
        active: current.active + (body.user.isActive ? 1 : 0),
      }));
      closeModal();
      feedback.success("เพิ่มผู้ใช้แล้ว");
      router.refresh();
    } catch {
      setModalError("เพิ่มผู้ใช้ไม่สำเร็จ กรุณาตรวจสอบข้อมูลและเครือข่ายแล้วลองอีกครั้ง");
      feedback.error("เพิ่มผู้ใช้ไม่สำเร็จ", "กรุณาตรวจสอบข้อมูลแล้วลองอีกครั้ง");
    } finally {
      setSaving(false);
    }
  }

  async function saveEdit() {
    if (!editing) return;
    const [firstName, lastName] = splitFullName(formName);
    if (!firstName) {
      setModalError("กรุณากรอกชื่อ-นามสกุล");
      return;
    }
    setSaving(true);
    setModalError(null);
    try {
      const response = await fetch(`/api/admin/users/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          studentId: formStudentId.trim() || null,
          employeeCode: formEmployeeCode.trim() || null,
          ...(formRole === "STUDENT" && enrollmentView === "CURRENT_TERM" ? { enrollment: {
            branchName: formShopCode.trim(),
            programLevel: formProgramLevel.trim(),
            yearLevel: Number(formYearLevel),
            section: formSection.trim(),
            academicYear: Number(editEnrollmentMode === "new" ? newAcademicYear : formAcademicYear),
            semester: Number(editEnrollmentMode === "new" ? newSemester : formSemester),
          } } : {}),
          role: formRole,
          isActive: formActive,
        }),
      });
      if (!response.ok)
        throw new Error(await readApiError(response, "บันทึกไม่สำเร็จ"));
      const body = (await response.json()) as { user: ManagerUser };
      const previous = editing;
      if (enrollmentView === "CURRENT_TERM") {
        setUsers((current) =>
          current.map((item) => (item.id === previous.id ? body.user : item)),
        );
      }
      setStats((current) => ({
        ...current,
        students:
          current.students -
          (previous.role === "STUDENT" ? 1 : 0) +
          (body.user.role === "STUDENT" ? 1 : 0),
        admins:
          current.admins -
          (previous.role === "ADMIN" ? 1 : 0) +
          (body.user.role === "ADMIN" ? 1 : 0),
        active:
          current.active -
          (previous.isActive ? 1 : 0) +
          (body.user.isActive ? 1 : 0),
      }));
      closeModal();
      feedback.success("บันทึกข้อมูลผู้ใช้แล้ว");
      router.refresh();
    } catch {
      setModalError("บันทึกไม่สำเร็จ กรุณาตรวจสอบข้อมูลและเครือข่ายแล้วลองอีกครั้ง");
      feedback.error("บันทึกผู้ใช้ไม่สำเร็จ", "กรุณาตรวจสอบข้อมูลแล้วลองอีกครั้ง");
    } finally {
      setSaving(false);
    }
  }

  async function resetPassword() {
    if (!editing) return;
    setSaving(true);
    setModalError(null);
    try {
      const response = await fetch(
        `/api/admin/users/${editing.id}/reset-password`,
        {
          method: "POST",
        },
      );
      if (!response.ok)
        throw new Error(
          await readApiError(response, "รีเซ็ตรหัสผ่านไม่สำเร็จ"),
        );
      const body = (await response.json()) as { temporaryPassword: string };
      setTempPassword(body.temporaryPassword);
      setConfirmingReset(false);
      feedback.success("รีเซ็ตรหัสผ่านแล้ว");
    } catch {
      setModalError("รีเซ็ตรหัสผ่านไม่สำเร็จ กรุณาลองอีกครั้ง");
      feedback.error("รีเซ็ตรหัสผ่านไม่สำเร็จ", "กรุณาลองอีกครั้ง");
    } finally {
      setSaving(false);
    }
  }

  async function deleteUser() {
    if (!editing) return;
    const requiredConfirmation = editing.studentId ?? fullNameOf(editing);
    if (deleteConfirmText.trim() !== requiredConfirmation) {
      setModalError("กรุณาพิมพ์ข้อความยืนยันให้ตรงก่อนลบนักศึกษา");
      return;
    }
    setSaving(true);
    setModalError(null);
    try {
      const response = await fetch(`/api/admin/users/${editing.id}`, {
        method: "DELETE",
      });
      if (!response.ok)
        throw new Error(await readApiError(response, "ลบไม่สำเร็จ"));
      const removed = editing;
      setUsers((current) => current.filter((item) => item.id !== removed.id));
      setStats((current) => ({
        total: current.total - 1,
        students: current.students - (removed.role === "STUDENT" ? 1 : 0),
        admins: current.admins - (removed.role === "ADMIN" ? 1 : 0),
        active: current.active - (removed.isActive ? 1 : 0),
      }));
      closeModal();
      setDeletedNotice(`ลบ ${fullNameOf(removed)} เรียบร้อยแล้ว`);
      feedback.success("ลบผู้ใช้แล้ว");
      router.refresh();
    } catch {
      setModalError("ลบไม่สำเร็จ กรุณาลองอีกครั้ง");
      feedback.error("ลบผู้ใช้ไม่สำเร็จ", "กรุณาลองอีกครั้ง");
    } finally {
      setSaving(false);
    }
  }

  const selectedTerm = termOptions.find((term) => term.id === academicTermId);
  const activeStudentFilterCount = [gradeLevel, section, shopCode, role].filter(Boolean).length;
  const selectedTermLabel = selectedTerm
    ? `ภาคเรียน ${selectedTerm.semester}/${selectedTerm.academicYear}`
    : "ภาคเรียนที่เลือก";
  const editAcademicYearOptions = [
    ...new Set([
      ...termOptions.map((term) => term.academicYear),
      Number(formAcademicYear),
      Number(newAcademicYear),
    ].filter(Number.isFinite)),
  ].sort((a, b) => a - b);
  const editChangedCount = editing
    ? [
        formName !== fullNameOf(editing),
        formStudentId !== (editing.studentId ?? ""),
        formEmployeeCode !== (editing.employeeCode ?? ""),
        formRole !== editing.role,
        formActive !== editing.isActive,
        formRole === "STUDENT" && enrollmentView === "CURRENT_TERM" && formShopCode !== (editing.shopCode ?? ""),
        formRole === "STUDENT" && enrollmentView === "CURRENT_TERM" && formProgramLevel !== (editing.programLevel ?? "ปวช."),
        formRole === "STUDENT" && enrollmentView === "CURRENT_TERM" && formYearLevel !== String(editing.yearLevel ?? 1),
        formRole === "STUDENT" && enrollmentView === "CURRENT_TERM" && formSection !== (editing.section ?? "A"),
        formRole === "STUDENT" &&
        enrollmentView === "CURRENT_TERM" &&
          (editEnrollmentMode === "new"
            ? newAcademicYear !== String(editing.academicYear ?? new Date().getFullYear() + 543)
            : formAcademicYear !== String(editing.academicYear ?? new Date().getFullYear() + 543)),
        formRole === "STUDENT" &&
        enrollmentView === "CURRENT_TERM" &&
          (editEnrollmentMode === "new"
            ? newSemester !== String(editing.semester ?? 1)
            : formSemester !== String(editing.semester ?? 1)),
      ].filter(Boolean).length
    : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="users-head">
        <div>
              <h1>จัดการบัญชีผู้ใช้</h1>
          <p>
            บัญชีทั้งหมด {stats.total} คน (ทั้งระบบ) ·{" "}
            {enrollmentView === "CURRENT_TERM"
              ? `รายชื่อใน${selectedTermLabel}`
              : `ผู้ฝึกอาชีพที่ยังไม่มีการลงทะเบียนใน${selectedTermLabel}`}{" "}
            {initialTotal} รายการตามตัวกรอง
          </p>
        </div>
        <div className="users-head-actions">
          <Link href="/admin/import" className="btn btn-outline">
            นำเข้ารายชื่อ
          </Link>
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            <span aria-hidden="true" style={{ fontSize: 18, lineHeight: 1 }}>
              +
            </span>
            เพิ่มนักศึกษา
          </button>
        </div>
      </div>

      <div className="users-stats">
        <section className="card users-stat" aria-label="ผู้ใช้ทั้งหมดทั้งระบบ">
          <span
            className="users-stat-icon"
            style={{ background: "#eaf1ff", color: "#1d63d8" }}
            aria-hidden="true"
          >
            <PersonIcon />
          </span>
          <div>
            <p className="users-stat-label">ผู้ใช้ทั้งหมด (ทั้งระบบ)</p>
            <p className="users-stat-value">{stats.total} คน</p>
          </div>
        </section>
        <section className="card users-stat" aria-label="ผู้ฝึกอาชีพทั้งหมดทั้งระบบ">
          <span
            className="users-stat-icon"
            style={{ background: "#dcfce7", color: "#15803d" }}
            aria-hidden="true"
          >
            <GradIcon />
          </span>
          <div>
            <p className="users-stat-label">ผู้ฝึกอาชีพ (บัญชี)</p>
            <p className="users-stat-value">{stats.students} คน</p>
          </div>
        </section>
        <section className="card users-stat" aria-label="เจ้าหน้าที่ทั้งหมดทั้งระบบ">
          <span
            className="users-stat-icon"
            style={{ background: "#fef3c7", color: "#92400e" }}
            aria-hidden="true"
          >
            <CardIcon />
          </span>
          <div>
            <p className="users-stat-label">เจ้าหน้าที่ (บัญชี)</p>
            <p className="users-stat-value">{stats.admins} คน</p>
          </div>
        </section>
        <section className="card users-stat" aria-label="บัญชีที่เปิดใช้งานทั้งระบบ">
          <span
            className="users-stat-icon"
            style={{ background: "#e6e6fa", color: "#3b3480" }}
            aria-hidden="true"
          >
            <CheckIcon />
          </span>
          <div>
            <p className="users-stat-label">บัญชีเปิดใช้งาน (ทั้งระบบ)</p>
            <p className="users-stat-value">{stats.active} คน</p>
          </div>
        </section>
      </div>

      <section className="users-filter-panel" aria-busy={isPending}>
        <div className="users-filter-title-row">
          <h2>รายชื่อนักศึกษา</h2>
          <div className="users-term-control">
            <label htmlFor="users-term" className="sr-only">ภาคเรียน</label>
            <span className="users-select-wrap">
              <select
                id="users-term"
                className="users-select"
                value={academicTermId}
                onChange={(event) => {
                  const next = event.target.value;
                  setAcademicTermId(next);
                  setShopCode("");
                  setGradeLevel("");
                  setSection("");
                  navigateWithFilters({
                    q,
                    role,
                    shopCode: "",
                    gradeLevel: "",
                    section: "",
                    academicTermId: next,
                  });
                }}
              >
                {termOptions.map((term) => (
                  <option key={term.id} value={term.id}>
                    {`ภาคเรียน ${term.semester}/${term.academicYear}`}
                  </option>
                ))}
              </select>
            </span>
          </div>
        </div>
        <div className="users-filter-top">
          <div className="users-enrollment-tabs" role="tablist" aria-label="มุมมองการลงทะเบียน">
            <button
              type="button"
              role="tab"
              aria-selected={enrollmentView === "CURRENT_TERM"}
              className={enrollmentView === "CURRENT_TERM" ? "active" : ""}
              onClick={() => {
                setEnrollmentView("CURRENT_TERM");
                navigateWithFilters({
                  role,
                  shopCode,
                  gradeLevel,
                  section,
                  enrollmentView: "CURRENT_TERM",
                });
              }}
            >
              ลงทะเบียนแล้ว <small>{enrollmentCounts.currentTerm}</small>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={enrollmentView === "NO_ENROLLMENT"}
              className={enrollmentView === "NO_ENROLLMENT" ? "active" : ""}
              disabled={!academicTermId}
              onClick={() => {
                setEnrollmentView("NO_ENROLLMENT");
                setRole("");
                setShopCode("");
                setGradeLevel("");
                setSection("");
                navigateWithFilters({
                  role: "",
                  shopCode: "",
                  gradeLevel: "",
                  section: "",
                  enrollmentView: "NO_ENROLLMENT",
                });
              }}
            >
              ยังไม่ลงทะเบียน <small>{enrollmentCounts.noEnrollment}</small>
            </button>
          </div>
        </div>
        <div className={`users-filter-controls${showMobileFilters ? " filters-expanded" : ""}`} role="search">
          <div className="users-search">
            <SearchIcon />
            <label htmlFor="users-q" className="sr-only">ค้นหาชื่อ / รหัส</label>
            <input
              id="users-q"
              type="search"
              className="input"
              placeholder="ค้นหาชื่อ / รหัส"
              value={q}
              maxLength={100}
              onChange={(event) => setQ(event.target.value)}
            />
          </div>
          {enrollmentView === "CURRENT_TERM" && (
            <button
              type="button"
              className="users-mobile-filter-toggle"
              aria-expanded={showMobileFilters}
              aria-controls="users-student-dropdown-filters"
              onClick={() => setShowMobileFilters((current) => !current)}
            >
              ตัวกรอง ({activeStudentFilterCount})
            </button>
          )}
          {enrollmentView === "CURRENT_TERM" ? (
            <div id="users-student-dropdown-filters" className="users-dropdown-filters">
              <div className="users-shop">
                <label htmlFor="users-year-level" className="sr-only">ชั้นปี</label>
                <span className="users-select-wrap">
                  <select id="users-year-level" className="users-select" value={gradeLevel}
                    onChange={(event) => {
                      const next = event.target.value;
                      setGradeLevel(next);
                      setSection("");
                      navigateWithFilters({ gradeLevel: next, section: "" });
                    }}>
                    <option value="">ทุกชั้นปี</option>
                    {[...new Set(classGroupOptions.map((option) => option.yearLevel))]
                      .sort((a, b) => a - b)
                      .map((year) => <option key={year} value={year}>ปี {year}</option>)}
                  </select>
                </span>
              </div>
              <div className="users-shop">
                <label htmlFor="users-section" className="sr-only">ห้อง</label>
                <span className="users-select-wrap">
                  <select id="users-section" className="users-select" value={section}
                    onChange={(event) => {
                      const next = event.target.value;
                      setSection(next);
                      navigateWithFilters({ section: next });
                    }}>
                    <option value="">ทุกห้อง</option>
                    {[...new Set(classGroupOptions
                      .filter((option) => !gradeLevel || option.yearLevel === Number(gradeLevel))
                      .map((option) => option.section))]
                      .sort()
                      .map((room) => <option key={room} value={room}>ห้อง {room}</option>)}
                  </select>
                </span>
              </div>
              <div className="users-shop">
                <label htmlFor="users-shop" className="sr-only">รหัสร้าน</label>
                <span className="users-select-wrap">
                  <select id="users-shop" className="users-select" value={shopCode}
                    onChange={(event) => {
                      const next = event.target.value;
                      setShopCode(next);
                      navigateWithFilters({ shopCode: next });
                    }}>
                    <option value="">ทุกร้าน</option>
                    {shopOptions.map((code) => <option key={code} value={code}>{code}</option>)}
                  </select>
                </span>
              </div>
              <div className="users-shop">
                <label htmlFor="users-role" className="sr-only">บทบาท</label>
                <span className="users-select-wrap">
                  <select id="users-role" className="users-select" value={role}
                    onChange={(event) => {
                      const next = event.target.value as Filters["role"];
                      setRole(next);
                      navigateWithFilters({ role: next });
                    }}>
                    <option value="">ทุกบทบาท</option>
                    <option value="STUDENT">ผู้ฝึกอาชีพ</option>
                    <option value="ADMIN">เจ้าหน้าที่</option>
                  </select>
                </span>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <div className="card users-table-card" aria-busy={isPending}>
        {tableError && (
          <p
            className="users-alert"
            role="alert"
            style={{ margin: "16px 24px 0" }}
          >
            {tableError}
          </p>
        )}
        {isPending ? <div className="users-table-loading"><LoadingSpinner size={44} /></div> : users.length === 0 ? (
          <p className="muted px-6 py-6 text-sm">
            {enrollmentView === "NO_ENROLLMENT"
              ? `ไม่พบบัญชีผู้ฝึกอาชีพที่ยังไม่มีการลงทะเบียนใน${selectedTermLabel}`
              : "ไม่พบผู้ใช้ตามเงื่อนไข"}
          </p>
        ) : (
          <div className="users-table-scroll">
            <table className="tbl">
              <caption className="sr-only">
                {enrollmentView === "CURRENT_TERM"
                  ? `รายชื่อผู้ใช้ใน${selectedTermLabel}`
                  : `บัญชีผู้ฝึกอาชีพที่ยังไม่มีการลงทะเบียนใน${selectedTermLabel}`}
              </caption>
              <thead>
                <tr>
                  <th scope="col">ชื่อ</th>
                  <th scope="col">รหัสนักศึกษา</th>
                  <th scope="col">รหัสพนักงาน</th>
                  <th scope="col">
                    {enrollmentView === "CURRENT_TERM" ? "ร้าน" : "สถานะการลงทะเบียน"}
                  </th>
                  <th scope="col">บทบาท</th>
                  <th scope="col">สถานะ</th>
                  <th scope="col">
                    <span className="sr-only">จัดการ</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className={user.role === "STUDENT" ? "users-student-row" : undefined}>
                    <td>
                      <span className="users-name">
                        <span
                          className="users-avatar"
                          data-tone={avatarTone(user.id)}
                          aria-hidden="true"
                        >
                          {(user.firstName || "?").charAt(0)}
                        </span>
                        {user.role === "STUDENT" ? (
                          <button
                            type="button"
                            className="users-student-name-button"
                            onClick={() => openStudentDetail(user)}
                            aria-label={`ดูรายละเอียดของ ${fullNameOf(user)}`}
                          >
                            <span className="users-student-name">{fullNameOf(user)}</span>
                            <span className="users-detail-link">ดูรายละเอียด ›</span>
                          </button>
                        ) : fullNameOf(user)}
                      </span>
                    </td>
                    <td>{user.studentId ?? "–"}</td>
                    <td>{user.employeeCode ?? "–"}</td>
                    <td>
                      {user.shopCode ? (
                        <span className="users-chip">{user.shopCode}</span>
                      ) : enrollmentView === "NO_ENROLLMENT" && user.role === "STUDENT" ? (
                        <span className="muted text-xs">
                          ยังไม่มีการลงทะเบียนใน{selectedTermLabel}
                        </span>
                      ) : (
                        "–"
                      )}
                      {user.role === "STUDENT" && (user.programLevel || user.yearLevel || user.section) && (
                        <div className="muted text-xs">
                          {[user.programLevel, user.yearLevel ? `ปี ${user.yearLevel}` : null, user.section ? `ห้อง ${user.section}` : null].filter(Boolean).join(" · ")}
                        </div>
                      )}
                    </td>
                    <td>
                      <span
                        className="users-chip users-chip-role"
                        data-role={user.role}
                      >
                        {user.role === "ADMIN" ? "เจ้าหน้าที่" : "ผู้ฝึกอาชีพ"}
                      </span>
                    </td>
                    <td>
                      <span className="users-status">
                        <Switch
                          checked={user.isActive}
                          disabled={pendingToggle === user.id}
                          label={`สถานะบัญชี ${fullNameOf(user)}`}
                          onChange={(next) => toggleActive(user, next)}
                        />
                        <span
                          className="users-status-label"
                          data-off={!user.isActive}
                        >
                          {user.isActive ? "ใช้งาน" : "ปิดใช้งาน"}
                        </span>
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="users-edit-btn"
                        onClick={() => openEdit(user)}
                      >
                        <PencilIcon />
                        แก้ไข
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager
          pathname="/admin/users"
          params={rawParams}
          page={page}
          totalPages={totalPages}
          numbered
          summary={`ผลลัพธ์ ${initialTotal} รายการ`}
        />
      </div>

      <Modal open={!!studentDetail} title="รายละเอียดนักศึกษา" onClose={closeStudentDetail} className="users-student-detail-modal">
        {studentDetail ? (
          <div className="users-student-detail-body">
            <div className="users-student-detail-head">
              <span className="users-avatar" data-tone={avatarTone(studentDetail.id)} aria-hidden="true">
                {(studentDetail.firstName || "?").charAt(0)}
              </span>
              <div>
                <h3>{fullNameOf(studentDetail)}</h3>
                <p>
                  รหัสนักศึกษา {studentDetail.studentId ?? "–"} · ร้าน {studentDetail.shopCode ?? "–"} · ปี {studentDetail.yearLevel ?? "–"} · ห้อง {studentDetail.section ?? "–"}
                </p>
              </div>
            </div>
            <section className="users-mood-section" aria-labelledby="users-mood-title">
              <h3 id="users-mood-title">อารมณ์หลังทำงาน</h3>
              <p className="users-mood-term">
                ภาค {termOptions.find((term) => term.id === academicTermId)?.semester ?? "–"}/{termOptions.find((term) => term.id === academicTermId)?.academicYear ?? "–"}
              </p>
              {!moodStats && !moodStatsError ? <div className="users-mood-loading"><LoadingSpinner size={40} /></div> : null}
              {moodStatsError ? (
                <div className="users-alert" role="alert">
                  <p>{moodStatsError}</p>
                  <button type="button" className="btn btn-outline" onClick={() => { setMoodStats(null); setMoodStatsError(null); setMoodStatsRetry((value) => value + 1); }}>ลองอีกครั้ง</button>
                </div>
              ) : moodStats ? <MoodStatsView stats={moodStats} /> : null}
            </section>
          </div>
        ) : null}
      </Modal>

      <Modal open={adding} title="เพิ่มนักศึกษา" description="กรอกข้อมูลเพื่อสร้างบัญชีผู้ใช้ใหม่" busy={saving} onClose={closeModal} className="users-modal" footer={
        <>
          <button type="button" className="btn btn-outline" disabled={saving} onClick={closeModal}>ยกเลิก</button>
          <button type="button" className="btn btn-primary" disabled={saving} onClick={saveAdd}>
            {saving ? <><LoadingSpinner size={18} hideText label="กำลังเพิ่มผู้ใช้" />กำลังบันทึก…</> : "เพิ่มนักศึกษา"}
          </button>
        </>
      }>
            <div className="users-modal-body">

              <div className="users-field">
                <label htmlFor="users-add-name" className="field-label">
                  ชื่อ-นามสกุล
                </label>
                <input
                  id="users-add-name"
                  type="text"
                  autoFocus
                  className="input"
                  style={{ marginTop: 6 }}
                  placeholder="เช่น สมชาย ใจดี"
                  value={formName}
                  maxLength={160}
                  onChange={(event) => setFormName(event.target.value)}
                />
              </div>

              <div className="users-field-row">
                <div className="users-field">
                  <label htmlFor="users-add-student" className="field-label">
                    รหัสนักศึกษา
                  </label>
                  <input
                    id="users-add-student"
                    type="text"
                    className="input"
                    style={{ marginTop: 6 }}
                    placeholder="เช่น 6630201006"
                    value={formStudentId}
                    maxLength={40}
                    onChange={(event) => setFormStudentId(event.target.value)}
                  />
                </div>
                <div className="users-field">
                  <label htmlFor="users-add-emp" className="field-label">
                    รหัสพนักงาน
                  </label>
                  <input
                    id="users-add-emp"
                    type="text"
                    className="input"
                    style={{ marginTop: 6 }}
                    placeholder="เช่น EMP006"
                    value={formEmployeeCode}
                    maxLength={40}
                    onChange={(event) =>
                      setFormEmployeeCode(event.target.value)
                    }
                  />
                </div>
              </div>

              <div className="users-field">
                <label htmlFor="users-add-shop" className="field-label">
                  รหัสร้าน
                </label>
                <input
                  id="users-add-shop"
                  type="text"
                  className="input"
                  style={{ marginTop: 6 }}
                  placeholder="เช่น SHOP01"
                  value={formShopCode}
                  maxLength={40}
                  onChange={(event) => setFormShopCode(event.target.value)}
                />
              </div>

              {formRole === "STUDENT" && (
                <div className="users-field-row">
                  <p className="muted col-span-full text-sm">เมื่อเลือกปีการศึกษา/ภาคเรียนใหม่ ระบบจะสร้าง Enrollment ของภาคเรียนนั้น โดยเก็บประวัติภาคเรียนเดิมไว้</p>
                  <label className="users-field">ระดับ/ชั้นปี/ห้อง
                    <input className="input" value={formProgramLevel} onChange={(e) => setFormProgramLevel(e.target.value)} placeholder="ปวช." />
                  </label>
                  <label className="users-field">ชั้นปี
                    <input className="input" type="number" min={1} max={3} value={formYearLevel} onChange={(e) => setFormYearLevel(e.target.value)} />
                  </label>
                  <label className="users-field">ห้อง
                    <input className="input" value={formSection} onChange={(e) => setFormSection(e.target.value)} />
                  </label>
                  <label className="users-field">ปีการศึกษา
                    <input className="input" type="number" min={2000} max={2700} value={formAcademicYear} onChange={(e) => setFormAcademicYear(e.target.value)} />
                  </label>
                  <label className="users-field">ภาคเรียน
                    <input className="input" type="number" min={1} max={3} value={formSemester} onChange={(e) => setFormSemester(e.target.value)} />
                  </label>
                </div>
              )}

              <div className="users-field">
                <span id="users-add-role-label" className="field-label">
                  บทบาท
                </span>
                <div
                  className="users-seg"
                  role="group"
                  aria-labelledby="users-add-role-label"
                  style={{ marginTop: 6 }}
                >
                  <button
                    type="button"
                    aria-pressed={formRole === "STUDENT"}
                    onClick={() => setFormRole("STUDENT")}
                  >
                    ผู้ฝึกอาชีพ
                  </button>
                  <button
                    type="button"
                    aria-pressed={formRole === "ADMIN"}
                    onClick={() => setFormRole("ADMIN")}
                  >
                    เจ้าหน้าที่
                  </button>
                </div>
              </div>

              <div className="users-statusbox">
                <div>
                  <p className="users-statusbox-title">เปิดใช้งานบัญชีทันที</p>
                </div>
                <span className="users-status">
                  <Switch
                    checked={formActive}
                    label="เปิดใช้งานบัญชีทันที"
                    onChange={setFormActive}
                  />
                </span>
              </div>

              {modalError && (
                <p className="users-alert" role="alert">
                  {modalError}
                </p>
              )}
            </div>
      </Modal>

      <Modal open={!!editing && !confirmingDelete} title="แก้ไขข้อมูลนักศึกษา" busy={saving} onClose={closeModal} className="users-edit-modal">
            {editing ? <>
            <div className="users-edit-header">
              <div className="users-modal-user users-edit-user">
                <span
                  className="users-avatar"
                  data-tone={avatarTone(editing.id)}
                  aria-hidden="true"
                >
                  {(editing.firstName || "?").charAt(0)}
                </span>
                <div>
                  <p className="users-modal-user-name">{fullNameOf(editing)}</p>
                  <p className="users-modal-user-meta">
                    <span className="users-chip">{editing.studentId ?? "–"}</span>
                    {editing.shopCode && <span className="users-chip">{editing.shopCode}</span>}
                    {editing.programLevel && (
                      <span>{editing.programLevel} · ปี {editing.yearLevel ?? "–"} / ห้อง {editing.section ?? "–"} · ภาค {editing.semester ?? "–"}/{editing.academicYear ?? "–"}</span>
                    )}
                  </p>
                </div>
                <span className="users-edit-active" data-active={formActive}>
                  {formActive ? "ใช้งาน" : "ปิดใช้งาน"}
                </span>
              </div>
            </div>

            <div className="users-edit-scroll">
              {enrollmentView === "NO_ENROLLMENT" && formRole === "STUDENT" && (
                <div className="users-edit-info" role="note">
                  ยังไม่มีการลงทะเบียนในภาคเรียนที่เลือก การบันทึกจากมุมมองนี้จะไม่เปลี่ยนข้อมูลการลงทะเบียน
                </div>
              )}
              <div className="users-edit-grid">
                <div className="users-edit-column">
                  <section className="users-edit-card">
                    <div className="users-edit-card-title">
                      <span className="users-edit-icon"><PersonIcon /></span>
                      <h3>ข้อมูลส่วนตัว</h3>
                    </div>
                    <div className="users-edit-field">
                      <label htmlFor="users-edit-name" className="field-label">ชื่อ-นามสกุล</label>
                      <input
                        id="users-edit-name"
                        type="text"
                        autoFocus
                        className="input"
                        value={formName}
                        maxLength={160}
                        onChange={(event) => setFormName(event.target.value)}
                      />
                    </div>
                    <div className="users-edit-fields-row">
                      <div className="users-edit-field">
                        <label htmlFor="users-edit-student" className="field-label">รหัสนักศึกษา</label>
                        <input
                          id="users-edit-student"
                          type="text"
                          className="input"
                          value={formStudentId}
                          maxLength={40}
                          onChange={(event) => setFormStudentId(event.target.value)}
                        />
                      </div>
                      <div className="users-edit-field">
                        <label htmlFor="users-edit-emp" className="field-label">รหัสพนักงาน</label>
                        <input
                          id="users-edit-emp"
                          type="text"
                          className="input"
                          value={formEmployeeCode}
                          maxLength={40}
                          onChange={(event) => setFormEmployeeCode(event.target.value)}
                        />
                      </div>
                    </div>
                  </section>

                  {enrollmentView === "CURRENT_TERM" && <section className="users-edit-card">
                    <div className="users-edit-card-title">
                      <span className="users-edit-icon"><CardIcon /></span>
                      <div>
                        <h3>ร้านฝึกงาน</h3>
                        <p>ร้านที่นักศึกษาฝึกงานในภาคเรียนนี้</p>
                      </div>
                    </div>
                    <div className="users-edit-field">
                      <label htmlFor="users-edit-shop" className="field-label">ร้าน / รหัสร้าน</label>
                      <input
                          id="users-edit-shop"
                          className="input users-edit-shop-input"
                          list="users-shop-options"
                          autoComplete="off"
                          value={formShopCode}
                          onChange={(event) => setFormShopCode(event.target.value)}
                      />
                      <datalist id="users-shop-options">
                        {shopOptions.map((code) => <option key={code} value={code} />)}
                      </datalist>
                    </div>
                  </section>}

                  <section className="users-edit-card">
                    <div className="users-edit-card-title">
                      <span className="users-edit-icon"><ShieldIcon /></span>
                      <h3>บัญชีผู้ใช้</h3>
                    </div>
                    <div className="users-edit-field">
                      <span id="users-edit-role-label" className="field-label">บทบาท</span>
                      <div
                        className="users-seg"
                        role="group"
                        aria-labelledby="users-edit-role-label"
                      >
                        <button
                          type="button"
                          aria-pressed={formRole === "STUDENT"}
                          onClick={() => setFormRole("STUDENT")}
                        >
                          ผู้ฝึกอาชีพ
                        </button>
                        <button
                          type="button"
                          aria-pressed={formRole === "ADMIN"}
                          onClick={() => setFormRole("ADMIN")}
                        >
                          เจ้าหน้าที่
                        </button>
                      </div>
                    </div>
                    <div className="users-edit-account-row">
                      <span className="field-label">สถานะบัญชี</span>
                      <span className="users-status">
                        <Switch
                          checked={formActive}
                          label="สถานะบัญชี"
                          onChange={setFormActive}
                        />
                        <span className="users-status-label" data-off={!formActive}>
                          {formActive ? "ใช้งาน" : "ปิดใช้งาน"}
                        </span>
                      </span>
                    </div>
                  </section>
                </div>

                {formRole === "STUDENT" && enrollmentView === "CURRENT_TERM" && (
                  <section className="users-edit-card users-edit-education">
                    <div className="users-edit-card-title">
                      <span className="users-edit-icon"><GradIcon /></span>
                      <div>
                        <h3>การศึกษา</h3>
                        <p>{editEnrollmentMode === "current" ? `ภาคเรียนปัจจุบัน ${formSemester}/${formAcademicYear}` : "สร้างการลงทะเบียนใหม่"}</p>
                      </div>
                    </div>
                    <div className="users-edit-tabs" role="tablist" aria-label="รูปแบบการแก้ไขข้อมูลการศึกษา">
                      <button
                        type="button"
                        role="tab"
                        id="users-edit-current-tab"
                        aria-controls="users-edit-enrollment-panel"
                        aria-selected={editEnrollmentMode === "current"}
                        onClick={() => setEditEnrollmentMode("current")}
                      >
                        แก้ไขภาคเรียนนี้
                      </button>
                      <button
                        type="button"
                        role="tab"
                        id="users-edit-new-tab"
                        aria-controls="users-edit-enrollment-panel"
                        aria-selected={editEnrollmentMode === "new"}
                        onClick={() => setEditEnrollmentMode("new")}
                      >
                        ย้าย / เลื่อนปีการเรียนใหม่
                      </button>
                    </div>
                    {editEnrollmentMode === "new" && (
                      <div className="users-edit-info" role="note">
                        ระบบจะสร้างการลงทะเบียนใหม่ในภาคเรียนที่เลือก ประวัติของภาคเรียนเดิมยังอยู่ครบ ไม่ถูกลบ
                      </div>
                    )}
                    <div
                      id="users-edit-enrollment-panel"
                      className="users-edit-fields-row users-edit-fields-row--education"
                      role="tabpanel"
                      aria-labelledby={editEnrollmentMode === "current" ? "users-edit-current-tab" : "users-edit-new-tab"}
                    >
                      {editEnrollmentMode === "new" && (
                        <>
                          <div className="users-edit-field">
                            <label htmlFor="users-edit-new-year" className="field-label">ปีการศึกษาใหม่</label>
                            <span className="users-select-wrap">
                              <select
                                id="users-edit-new-year"
                                className="users-select"
                                value={newAcademicYear}
                                onChange={(event) => setNewAcademicYear(event.target.value)}
                              >
                                {editAcademicYearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
                              </select>
                            </span>
                          </div>
                          <div className="users-edit-field">
                            <label htmlFor="users-edit-new-semester" className="field-label">ภาคเรียนใหม่</label>
                            <span className="users-select-wrap">
                              <select
                                id="users-edit-new-semester"
                                className="users-select"
                                value={newSemester}
                                onChange={(event) => setNewSemester(event.target.value)}
                              >
                                {[1, 2].map((semester) => <option key={semester} value={semester}>{semester}</option>)}
                              </select>
                            </span>
                          </div>
                        </>
                      )}
                      <div className="users-edit-field">
                        <label htmlFor="users-edit-program" className="field-label">ระดับการศึกษา</label>
                        <input
                          id="users-edit-program"
                          className="input"
                          value={formProgramLevel}
                          onChange={(event) => setFormProgramLevel(event.target.value)}
                        />
                      </div>
                      <div className="users-edit-field">
                        <label htmlFor="users-edit-year-level" className="field-label">ชั้นปี</label>
                        <input
                          id="users-edit-year-level"
                          className="input"
                          type="number"
                          min={1}
                          max={3}
                          value={formYearLevel}
                          onChange={(event) => setFormYearLevel(event.target.value)}
                        />
                      </div>
                      <div className="users-edit-field">
                        <label htmlFor="users-edit-section" className="field-label">ห้อง</label>
                        <input
                          id="users-edit-section"
                          className="input"
                          value={formSection}
                          onChange={(event) => setFormSection(event.target.value)}
                        />
                      </div>
                      {editEnrollmentMode === "current" && (
                        <>
                          <div className="users-edit-field">
                            <label htmlFor="users-edit-current-year" className="field-label">ปีการศึกษา</label>
                            <input id="users-edit-current-year" className="input users-edit-locked" value={formAcademicYear} readOnly />
                          </div>
                          <div className="users-edit-field">
                            <label htmlFor="users-edit-current-semester" className="field-label">ภาคเรียน</label>
                            <input id="users-edit-current-semester" className="input users-edit-locked" value={formSemester} readOnly />
                          </div>
                        </>
                      )}
                    </div>
                    {editEnrollmentMode === "new" && (
                      <div className="users-edit-term-preview">
                        <span>ก่อน</span>
                        <strong>ภาค {formSemester}/{formAcademicYear} · {formProgramLevel} ปี {formYearLevel}/{formSection}</strong>
                        <span>→ หลัง</span>
                        <strong>ภาค {newSemester}/{newAcademicYear} · {formProgramLevel} ปี {formYearLevel}/{formSection}</strong>
                      </div>
                    )}
                  </section>
                )}
              </div>

              {tempPassword && (
                <p className="users-temp-pass" role="status">
                  รหัสผ่านใหม่: <strong>{tempPassword}</strong> — แจ้งให้นักศึกษาเป็นการส่วนตัว
                </p>
              )}
              {confirmingReset && (
                <div className="users-confirm">
                  <p style={{ margin: "0 0 10px" }}>
                    รีเซ็ตรหัสผ่านของ {fullNameOf(editing)} กลับเป็นรหัสเริ่มต้น (รหัสพนักงาน) ใช่หรือไม่?
                  </p>
                  <div className="users-foot-group">
                    <button type="button" className="btn btn-outline" disabled={saving} onClick={() => setConfirmingReset(false)}>ยกเลิก</button>
                    <button type="button" className="btn btn-primary" disabled={saving} onClick={resetPassword}>{saving ? <><LoadingSpinner size={18} hideText label="กำลังรีเซ็ตรหัสผ่าน" />กำลังรีเซ็ต…</> : "ยืนยันรีเซ็ต"}</button>
                  </div>
                </div>
              )}
              {modalError && <p className="users-alert" role="alert">{modalError}</p>}
            </div>
            <div className="users-modal-foot users-edit-footer">
              <div className="users-foot-group users-edit-actions">
                {!confirmingReset && (
                  <>
                    <button
                      type="button"
                      className="btn btn-outline"
                      disabled={saving}
                      onClick={() => {
                        setModalError(null);
                        setConfirmingDelete(false);
                        setConfirmingReset(true);
                      }}
                    >
                      รีเซ็ตรหัสผ่าน
                    </button>
                    <button
                      type="button"
                      className="users-btn-danger-outline"
                      disabled={saving}
                      onClick={() => {
                        setModalError(null);
                        setConfirmingReset(false);
                        setDeleteConfirmText("");
                        setConfirmingDelete(true);
                      }}
                    >
                      ลบนักศึกษา
                    </button>
                  </>
                )}
              </div>
              <span className="users-edit-change-count">
                {editChangedCount ? `เปลี่ยนแปลง ${editChangedCount} รายการ` : "ยังไม่มีการเปลี่ยนแปลง"}
              </span>
              <div className="users-foot-group">
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={saving}
                  onClick={closeModal}
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={saving}
                  onClick={saveEdit}
                >
                  {saving ? <><LoadingSpinner size={18} hideText label="กำลังบันทึกผู้ใช้" />กำลังบันทึก…</> : "บันทึกการเปลี่ยนแปลง"}
                </button>
              </div>
            </div>
            </> : null}
      </Modal>
      <Modal open={!!editing && confirmingDelete} title={editing?.role === "STUDENT" ? "ลบนักศึกษาถาวร?" : "ลบบัญชีผู้ใช้ถาวร?"} description="การลบนี้ย้อนกลับไม่ได้" busy={saving} onClose={() => { setConfirmingDelete(false); setDeleteConfirmText(""); setModalError(null); }} className="users-delete-modal-shell" footer={
        <>
          <button type="button" className="btn btn-outline" disabled={saving} onClick={() => { setConfirmingDelete(false); setDeleteConfirmText(""); setModalError(null); }}>ยกเลิก</button>
          <button type="button" className="users-delete-button" disabled={saving || deleteConfirmText.trim() !== (editing?.studentId ?? (editing ? fullNameOf(editing) : ""))} onClick={deleteUser}>
            {saving ? <><LoadingSpinner size={18} hideText label="กำลังลบผู้ใช้" />กำลังลบ…</> : "ลบถาวร"}
          </button>
        </>
      }>
            {editing ? <>
            <div className="users-delete-user">
              <span className="users-avatar" data-tone={avatarTone(editing.id)} aria-hidden="true">
                {(editing.firstName || "?").charAt(0)}
              </span>
              <div>
                <strong>{fullNameOf(editing)}</strong>
                <span>{editing.studentId ?? "ไม่มีรหัสนักศึกษา"}{editing.shopCode ? ` · ${editing.shopCode}` : ""}</span>
              </div>
            </div>
            <div className="users-delete-warning">
              <strong>โปรดตรวจสอบก่อนลบ</strong>
              <p>ระบบจะปฏิเสธการลบหากบัญชีมีประวัติการลงเวลาหรือการลา และไม่อนุญาตให้ลบบัญชีของตนเอง</p>
            </div>
            <div className="users-edit-field users-delete-confirm-field">
              <label htmlFor="users-delete-confirm" className="field-label">
                พิมพ์{editing.studentId ? "รหัสนักศึกษา" : "ชื่อ-นามสกุล"} <strong>{editing.studentId ?? fullNameOf(editing)}</strong> เพื่อยืนยัน
              </label>
              <input
                id="users-delete-confirm"
                type="text"
                autoFocus
                className="input"
                value={deleteConfirmText}
                onChange={(event) => {
                  setDeleteConfirmText(event.target.value);
                  setModalError(null);
                }}
                aria-invalid={Boolean(modalError)}
              />
            </div>
            {modalError && <p className="users-alert" role="alert">{modalError}</p>}
            <p className="users-delete-note">หากมีข้อมูลประวัติ ระบบจะแจ้งและยกเลิกการลบโดยอัตโนมัติ</p>
            </> : null}
      </Modal>
      {deletedNotice && (
        <div className="users-delete-toast" role="status">
          <span aria-hidden="true">✓</span>
          <span>{deletedNotice}</span>
        </div>
      )}
    </div>
  );
}
