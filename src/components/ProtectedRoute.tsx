import { ReactNode } from "react";
import { Navigate, useLocation } from "@/lib/router-compat";
import { useAuth } from "@/hooks/useAuth";
import LoadingState from "@/components/ui/LoadingState";

const ProtectedRoute = ({
  children,
  requiredRole,
}: {
  children: ReactNode;
  requiredRole?: 'owner' | 'business' | undefined;
}) => {
  const { user, userRole, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <LoadingState fullScreen />;

  if (!user) {
    return (
      <Navigate
        to={`/auth?redirect=${encodeURIComponent(location.pathname)}`}
        replace
      />
    );
  }

  // Role is still being fetched after auth state change
  if (requiredRole && userRole === null) return <LoadingState fullScreen />;

  if (requiredRole === 'owner' && userRole !== 'owner') {
    return <Navigate to="/business" replace />;
  }
  if (requiredRole === 'business' && userRole !== 'business') {
    return <Navigate to="/owner" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
