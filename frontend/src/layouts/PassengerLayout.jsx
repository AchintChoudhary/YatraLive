import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Search,
  Navigation,
  Bell,
  History,
  UserRound,
  LogOut,
  LogIn,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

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
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/passenger/login');
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] flex">
      <div
        className={`fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px] transition-opacity duration-200 lg:hidden ${
          sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-60 bg-[#1A1A1A] text-white flex flex-col transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#2E2E2E]">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="YatraLive logo"
              className="w-9 h-9 rounded-lg object-contain bg-white p-0.5"
            />
            <div className="leading-tight">
              <p className="text-sm font-semibold">YatraLive</p>
              <p className="text-[11px] text-slate-300">
                {user ? 'Passenger Portal' : 'Guest Passenger'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-slate-300 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Passenger navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon }, idx) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              style={{ animationDelay: `${idx * 25}ms` }}
              className={({ isActive }) =>
                `group animate-enter-subtle flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ease-out active:scale-[0.98] min-h-[44px] ${
                  isActive
                    ? 'bg-[#F5A623] text-white shadow-xs'
                    : 'text-slate-200 hover:bg-[#2A2A2A] hover:text-white'
                }`
              }
            >
              <Icon className="w-5 h-5 shrink-0 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-[#2E2E2E]">
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="group w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-[#2A2A2A] hover:text-white transition-all duration-150 ease-out active:scale-[0.98] min-h-[44px]"
            >
              <LogOut className="w-5 h-5 shrink-0 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
              <span>Logout</span>
            </button>
          ) : (
            <Link
              to="/login?role=passenger"
              onClick={() => setSidebarOpen(false)}
              className="group w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#F5A623] hover:bg-[#2A2A2A] transition-all duration-150 ease-out active:scale-[0.98] min-h-[44px]"
            >
              <LogIn className="w-5 h-5 shrink-0 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
              <span>Login / Sign Up</span>
            </Link>
          )}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#1A1A1A] hover:bg-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-[#64748B] hidden sm:inline">
              {user ? (
                <>
                  Passenger: <strong className="text-[#1A1A1A]">{user.fullName}</strong>
                </>
              ) : (
                <strong className="text-[#1A1A1A]">Guest Passenger</strong>
              )}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
