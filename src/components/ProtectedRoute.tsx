import { ReactNode, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "@/lib/router-compat";
import { useAuth } from "@/hooks/useAuth";
import LoadingState from "@/components/ui/LoadingState";

// Redirects once per target, like react-router's <Navigate>: the router's own Navigate
// re-navigates on every render, which loops while the auth state is still settling.
const Navigate = ({ to }: { to: string; replace?: boolean }) => {
  const navigate = useNavigate();
  // Keep the first target: the location changes while this redirect is still on screen.
  const target = useRef(to);
  useEffect(() => {
    navigate(target.current, { replace: true });
  }, [navigate]);
  return null;
};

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
