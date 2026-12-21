import { createFileRoute } from "@tanstack/react-router";
import Search from "@/pages/Search";

export const Route = createFileRoute("/search")({
  // Signed-in, browser-only screen: rendered in the browser as before.
  ssr: false,
  component: Search,
});
