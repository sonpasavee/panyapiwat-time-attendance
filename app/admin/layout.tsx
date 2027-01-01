import DashboardShell, { adminNavItems } from "../components/dashboard-shell";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardShell brandSub="ผู้ดูแลระบบ" items={adminNavItems}>
      {children}
    </DashboardShell>
  );
}
