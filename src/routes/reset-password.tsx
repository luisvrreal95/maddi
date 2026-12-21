import { createFileRoute } from "@tanstack/react-router";
import ResetPassword from "@/pages/ResetPassword";

export const Route = createFileRoute("/reset-password")({
  // Signed-in, browser-only screen: rendered in the browser as before.
  ssr: false,
  component: ResetPassword,
});
