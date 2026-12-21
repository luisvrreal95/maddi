import { createFileRoute } from "@tanstack/react-router";
import AdminDashboard from "@/pages/AdminDashboard";

export const Route = createFileRoute("/admin/")({
  // Signed-in, browser-only screen: rendered in the browser as before.
  ssr: false,
  component: AdminDashboard,
});
