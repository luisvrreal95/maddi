import { createFileRoute } from "@tanstack/react-router";
import ProtectedRoute from "@/components/ProtectedRoute";
import AddProperty from "@/pages/AddProperty";

export const Route = createFileRoute("/owner/add-property")({
  // Signed-in, browser-only screen: rendered in the browser as before.
  ssr: false,
  component: () => (
    <ProtectedRoute requiredRole="owner">
      <AddProperty />
    </ProtectedRoute>
  ),
});
