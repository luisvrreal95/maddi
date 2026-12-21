import { createFileRoute } from "@tanstack/react-router";
import PublicProfile from "@/pages/PublicProfile";

export const Route = createFileRoute("/profile/$userId")({
  // Signed-in, browser-only screen: rendered in the browser as before.
  ssr: false,
  component: PublicProfile,
});
