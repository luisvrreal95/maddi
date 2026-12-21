import { createFileRoute } from "@tanstack/react-router";
import BillboardDetail from "@/pages/BillboardDetail";

export const Route = createFileRoute("/billboard/$id")({
  // Signed-in, browser-only screen: rendered in the browser as before.
  ssr: false,
  component: BillboardDetail,
});
