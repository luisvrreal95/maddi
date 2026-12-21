import { createFileRoute } from "@tanstack/react-router";
import ProtectedRoute from "@/components/ProtectedRoute";
import OwnerDashboard from "@/pages/OwnerDashboard";

export const Route = createFileRoute("/owner/")({
  // Signed-in, browser-only screen: rendered in the browser as before.
  ssr: false,
  component: () => (
    <ProtectedRoute requiredRole="owner">
      <OwnerDashboard />
    </ProtectedRoute>
  ),
});
