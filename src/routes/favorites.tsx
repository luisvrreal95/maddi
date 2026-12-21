import { createFileRoute } from "@tanstack/react-router";
import ProtectedRoute from "@/components/ProtectedRoute";
import Favorites from "@/pages/Favorites";

export const Route = createFileRoute("/favorites")({
  // Signed-in, browser-only screen: rendered in the browser as before.
  ssr: false,
  component: () => (
    <ProtectedRoute>
      <Favorites />
    </ProtectedRoute>
  ),
});
