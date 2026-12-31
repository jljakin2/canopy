import type { Metadata } from "next";
import { Geist, Geist_Mono, Literata } from "next/font/google";
import { ThemeProvider } from "next-themes";

import { Toaster } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import "./globals.css";

const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// Only for customers' exact words.
const literata = Literata({ variable: "--font-literata", subsets: ["latin", "latin-ext"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: "Canopy",
  description: "A tool for user discovery that makes a team think.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // next-themes sets the class on <html> before the first paint, so React finds it changed.
    <html
      lang="en"
      className={cn(geistSans.variable, geistMono.variable, literata.variable, "h-full antialiased")}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider attribute="class" disableTransitionOnChange>
          <TooltipProvider>
            <Toaster>{children}</Toaster>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
