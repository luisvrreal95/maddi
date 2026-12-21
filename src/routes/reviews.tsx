import { createFileRoute } from "@tanstack/react-router";
import ProtectedRoute from "@/components/ProtectedRoute";
import Reviews from "@/pages/Reviews";

export const Route = createFileRoute("/reviews")({
  // Signed-in, browser-only screen: rendered in the browser as before.
  ssr: false,
  component: () => (
    <ProtectedRoute>
      <Reviews />
    </ProtectedRoute>
  ),
});
