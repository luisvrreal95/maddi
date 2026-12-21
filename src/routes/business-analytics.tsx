import { createFileRoute } from "@tanstack/react-router";
import ProtectedRoute from "@/components/ProtectedRoute";
import BusinessAnalytics from "@/pages/BusinessAnalytics";

export const Route = createFileRoute("/business-analytics")({
  // Signed-in, browser-only screen: rendered in the browser as before.
  ssr: false,
  component: () => (
    <ProtectedRoute requiredRole="business">
      <BusinessAnalytics />
    </ProtectedRoute>
  ),
});
