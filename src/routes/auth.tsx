import { createFileRoute } from "@tanstack/react-router";
import Auth from "@/pages/Auth";

export const Route = createFileRoute("/auth")({
  // Signed-in, browser-only screen: rendered in the browser as before.
  ssr: false,
  component: Auth,
});
