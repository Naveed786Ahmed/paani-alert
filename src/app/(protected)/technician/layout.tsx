import { requireTechnician } from "@/lib/auth/guards";
import { RoleShell } from "@/components/auth/role-shell";

export const dynamic = "force-dynamic";

export default async function TechnicianLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireTechnician();
  return <RoleShell profile={profile}>{children}</RoleShell>;
}
