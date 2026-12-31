"use client";

import { FileTextIcon, GavelIcon, InboxIcon, LightbulbIcon, type LucideIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { WorkspaceMenu } from "@/components/app-frame/workspace-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

const places: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/review", label: "Review", icon: InboxIcon },
  { href: "/interviews", label: "Interviews and notes", icon: FileTextIcon },
  { href: "/customers", label: "Customers", icon: UsersIcon },
  { href: "/principles", label: "Principles", icon: LightbulbIcon },
  { href: "/decisions", label: "Decisions", icon: GavelIcon },
];

/** The five places, with the workspace menu at the foot. On a phone it opens as a drawer. */
export function AppSidebar({
  workspaceName,
  email,
  waiting,
}: {
  workspaceName: string;
  email: string;
  /** How many pieces wait in Review. Arrives by itself, after the frame. */
  waiting: React.ReactNode;
}) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  return (
    <Sidebar>
      <SidebarHeader className="h-12 justify-center">
        <span className="px-step-2 text-ui font-semibold">Canopy</span>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <nav aria-label="Main">
            <SidebarMenu>
              {places.map(({ href, label, icon: Icon }) => {
                const here = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton
                      isActive={here}
                      className="max-md:h-11"
                      render={
                        <Link
                          href={href}
                          aria-current={here ? "page" : undefined}
                          onClick={() => setOpenMobile(false)}
                        />
                      }
                    >
                      <Icon aria-hidden="true" />
                      <span>{label}</span>
                    </SidebarMenuButton>
                    {href === "/review" && waiting}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </nav>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <WorkspaceMenu workspaceName={workspaceName} email={email} />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

export function WaitingBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <SidebarMenuBadge className="max-md:peer-data-[size=default]/menu-button:top-3">
      {count}
      <span className="sr-only"> waiting</span>
    </SidebarMenuBadge>
  );
}
