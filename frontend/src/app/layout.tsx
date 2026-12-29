import type { Metadata } from "next";

import "./globals.css";
import { AppShell } from "@/components/app/app-shell";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "GraderKit",
  description: "Local-first LLM evaluation. Score AI answers against your own rules.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
