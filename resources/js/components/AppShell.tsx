import type { ReactNode } from "react";
export default function AppShell({ children }: { children?: ReactNode; variant?: string }) {
  return <div className="flex min-h-screen w-full flex-col">{children}</div>;
}
