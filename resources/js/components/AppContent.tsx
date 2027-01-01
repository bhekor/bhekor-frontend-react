import type { ReactNode } from "react";
export default function AppContent({
  children,
  className,
}: {
  children?: ReactNode;
  variant?: string;
  className?: string;
}) {
  return <main className={className}>{children}</main>;
}
