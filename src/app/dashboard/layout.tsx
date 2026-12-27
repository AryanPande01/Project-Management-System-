import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";

/**
 * Authenticated app shell. Server-side auth guard (belt-and-suspenders with the
 * edge middleware) then renders the sidebar + header around the page content.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <AppShell
      user={{
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        isDemo: user.isDemo,
      }}
    >
      {children}
    </AppShell>
  );
}
