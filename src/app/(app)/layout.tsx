import { AppFrame } from "@/components/app-frame/app-frame";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return <AppFrame>{children}</AppFrame>;
}
