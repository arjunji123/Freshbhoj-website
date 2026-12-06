"use client";

import type { ReactNode } from "react";
import { AdminAuthProvider } from "../../lib/admin/AdminAuthProvider";
import { ToastProvider } from "./_ui/Toast";

export default function AdminProviders({ children }: { children: ReactNode }) {
  return (
    <AdminAuthProvider>
      <ToastProvider>{children}</ToastProvider>
    </AdminAuthProvider>
  );
}
