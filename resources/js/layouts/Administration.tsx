import { AppLayout } from "./AppLayout";
import { useAdmin } from "@/hooks/useAdmin";
import type { ReactNode } from "react";
export default function Administration({
  children,
  breadcrumbs,
}: {
  children?: ReactNode;
  breadcrumbs?: { title: string; href?: string }[];
}) {
  const admin = useAdmin();
  return (
    <AppLayout admin={admin} breadcrumbs={breadcrumbs}>
      {children}
    </AppLayout>
  );
}
