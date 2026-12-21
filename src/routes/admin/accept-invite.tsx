import { createFileRoute } from "@tanstack/react-router";
import AdminAcceptInvite from "@/pages/AdminAcceptInvite";

export const Route = createFileRoute("/admin/accept-invite")({
  // Signed-in, browser-only screen: rendered in the browser as before.
  ssr: false,
  component: AdminAcceptInvite,
});
