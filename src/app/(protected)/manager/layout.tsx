import { requireManager } from "@/lib/auth/guards";
import { RoleShell } from "@/components/auth/role-shell";

export const dynamic = "force-dynamic";

export default async function ManagerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireManager();
  return <RoleShell profile={profile}>{children}</RoleShell>;
}
