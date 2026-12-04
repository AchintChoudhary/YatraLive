import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">
        <div className="text-sm font-medium text-[#64748B]">Restoring session...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const fallbackLogin = allowedRoles?.includes('DRIVER') ? '/driver/login' : '/passenger/login';
    return <Navigate to={fallbackLogin} state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const redirectPath = user.role === 'DRIVER' ? '/driver/dashboard' : '/passenger/dashboard';
    return <Navigate to={redirectPath} replace />;
  }

  return children;
}
