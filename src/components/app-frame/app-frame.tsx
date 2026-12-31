import { cookies } from "next/headers";
import { Suspense } from "react";

import { AppSidebar, WaitingBadge } from "@/components/app-frame/app-sidebar";
import { PageSkeleton } from "@/components/shell/page";
import { Sidebar, SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { countWaiting } from "@/lib/data/queries";
import { signedIn } from "@/lib/supabase/signed-in";

/**
 * The sidebar beside the page. The window never scrolls: each page's body does.
 * A page that reads data wraps that part in its own Suspense with a PageSkeleton, so opening it is instant.
 */
export function AppFrame({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<FrameSkeleton />}>
      <Frame>{children}</Frame>
    </Suspense>
  );
}

async function Frame({ children }: { children: React.ReactNode }) {
  const [{ workspaceName, email }, cookieStore] = await Promise.all([signedIn(), cookies()]);
  return (
    <SidebarProvider className="h-svh" defaultOpen={cookieStore.get("sidebar_state")?.value !== "false"}>
      <AppSidebar
        workspaceName={workspaceName}
        email={email}
        waiting={
          <Suspense fallback={null}>
            <Waiting />
          </Suspense>
        }
      />
      {/* SidebarInset is the page's <main>. */}
      <SidebarInset className="min-h-0 min-w-0 overflow-hidden">
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}

async function Waiting() {
  const { supabase } = await signedIn();
  // The count is an extra: failing to read it does not take the page down.
  return <WaitingBadge count={await countWaiting(supabase).catch(() => 0)} />;
}

function FrameSkeleton() {
  return (
    <SidebarProvider className="h-svh">
      <Sidebar />
      <SidebarInset className="min-h-0 min-w-0 overflow-hidden">
        <PageSkeleton />
      </SidebarInset>
    </SidebarProvider>
  );
}
