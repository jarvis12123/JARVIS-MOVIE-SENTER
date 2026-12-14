
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const ownerEmail = process.env.JARVIS_OWNER_EMAIL
    ?.trim()
    .toLowerCase();

  // Owner email must be configured.
  if (!ownerEmail) {
    redirect("/login");
  }

  // Verify the authenticated Supabase user on the server.
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error
  } = await supabase.auth.getUser();

  const userEmail = user?.email?.trim().toLowerCase() ?? "";

  // Only the configured owner can access the dashboard.
  if (error || !userEmail || userEmail !== ownerEmail) {
    redirect("/login");
  }

  return (
    <DashboardShell userEmail={userEmail}>
      {children}
    </DashboardShell>
  );
}
