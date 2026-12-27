import { useNavigate } from 'react-router-dom';
import {
  Search,
  Navigation,
  Bell,
  History,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import DashboardShell from './DashboardShell';

const NAV_ITEMS = [
  { to: '/passenger/dashboard', label: 'Search Buses', icon: Search },
  { to: '/passenger/live-tracking', label: 'Live Tracking', icon: Navigation },
  { to: '/passenger/pickup-requests', label: 'Pickup Requests', icon: Bell },
  { to: '/passenger/history', label: 'Tracking History', icon: History },
  { to: '/passenger/profile', label: 'Profile', icon: UserRound },
];

export default function PassengerLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/passenger/login');
  };

  return (
    <DashboardShell
      portalLabel={user ? 'Passenger Portal' : 'Guest Passenger'}
      navItems={NAV_ITEMS}
      ctaButton={{ to: '/passenger/live-tracking', label: 'Live Tracking', icon: Navigation }}
      notificationTo="/passenger/pickup-requests"
      hasNotificationDot={Boolean(user)}
      profileTo="/passenger/profile"
      dashboardTo="/passenger/dashboard"
      user={user}
      onLogout={handleLogout}
      loginTo="/login?role=passenger"
    />
  );
}
