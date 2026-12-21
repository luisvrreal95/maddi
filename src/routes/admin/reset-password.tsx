import { createFileRoute } from "@tanstack/react-router";
import AdminResetPassword from "@/pages/AdminResetPassword";

export const Route = createFileRoute("/admin/reset-password")({
  // Signed-in, browser-only screen: rendered in the browser as before.
  ssr: false,
  component: AdminResetPassword,
});
