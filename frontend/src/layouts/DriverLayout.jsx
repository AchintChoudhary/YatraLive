import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BusFront,
  Route as RouteIcon,
  Navigation,
  Bell,
  History,
  UserRound,
  Plus,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import DashboardShell from './DashboardShell';

const NAV_ITEMS = [
  { to: '/driver/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/driver/buses', label: 'My Bus', icon: BusFront },
  { to: '/driver/routes', label: 'Routes', icon: RouteIcon },
  { to: '/driver/active-trip', label: 'Active Trip', icon: Navigation },
  { to: '/driver/pickup-requests', label: 'Pickup Requests', icon: Bell },
  { to: '/driver/history', label: 'Trip History', icon: History },
  { to: '/driver/profile', label: 'Profile', icon: UserRound },
];

export default function DriverLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/driver/login');
  };

  return (
    <DashboardShell
      portalLabel="Driver Portal"
      navItems={NAV_ITEMS}
      ctaButton={{ to: '/driver/routes/create', label: 'New Route', icon: Plus }}
      notificationTo="/driver/pickup-requests"
      profileTo="/driver/profile"
      dashboardTo="/driver/dashboard"
      user={user}
      onLogout={handleLogout}
      loginTo="/driver/login"
    />
  );
}
