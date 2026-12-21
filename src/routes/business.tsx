import { createFileRoute } from "@tanstack/react-router";
import ProtectedRoute from "@/components/ProtectedRoute";
import BusinessDashboard from "@/pages/BusinessDashboard";

export const Route = createFileRoute("/business")({
  // Signed-in, browser-only screen: rendered in the browser as before.
  ssr: false,
  component: () => (
    <ProtectedRoute requiredRole="business">
      <BusinessDashboard />
    </ProtectedRoute>
  ),
});
