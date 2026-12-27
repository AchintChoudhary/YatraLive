import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  LogIn,
  LogOut,
  Menu,
  UserRound,
  X,
} from 'lucide-react';

function getInitials(name) {
  if (!name) return 'U';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function DashboardShell({
  portalLabel,
  navItems,
  ctaButton,
  notificationTo,
  hasNotificationDot = true,
  profileTo,
  dashboardTo,
  user,
  onLogout,
  loginTo = '/login',
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  const activeNav = navItems.find(
    (item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`),
  );
  const pageTitle = activeNav?.label || portalLabel;

  useEffect(() => {
    function handleOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleLogoutClick = async () => {
    setDropdownOpen(false);
    await onLogout?.();
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#1A1A1A] flex flex-col">
      {/* Fixed-Top Header (64px) */}
      <header className="fixed top-0 inset-x-0 h-16 bg-white border-b border-[#E2E8F0] px-4 lg:px-6 flex items-center justify-between z-40">
        {/* Left section: Hamburger (mobile), Logo (32px height), Page Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-2 rounded-[8px] text-[#1a1a1a] hover:bg-[#fcfcfc] transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link to={dashboardTo} className="flex items-center gap-2.5 shrink-0">
            <img
              src="/logo.png"
              alt="YatraLive"
              className="h-8 w-8 rounded-[8px] object-contain"
            />
            <span className="hidden sm:inline text-sm font-bold tracking-tight text-[#1A1A1A]">
              YatraLive
            </span>
          </Link>

          <span className="hidden sm:inline-block h-4 w-px bg-[#efefef]" aria-hidden="true" />

          <h1 className="text-[16px] font-semibold text-[#1a1a1a] truncate">
            {pageTitle}
          </h1>
        </div>

        {/* Right section: CTA Button, Notification Icon with red dot, Profile Dropdown */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
          {ctaButton && (
            <Link
              to={ctaButton.to}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-[#F5A623] hover:bg-[#E09612] text-white text-[13px] font-semibold transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] shadow-xs"
            >
              {ctaButton.icon && <ctaButton.icon className="w-4 h-4 shrink-0" />}
              <span className="hidden sm:inline">{ctaButton.label}</span>
            </Link>
          )}

          {notificationTo && (
            <Link
              to={notificationTo}
              aria-label="Notifications"
              className="relative p-2 rounded-[8px] border border-[#efefef] bg-white text-[#666666] hover:text-[#1a1a1a] hover:bg-[#fcfcfc] transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
            >
              <Bell className="w-4 h-4" />
              {hasNotificationDot && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#ef4444] ring-2 ring-white" />
              )}
            </Link>
          )}

          {/* Profile Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen((o) => !o)}
              aria-expanded={dropdownOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-[8px] border border-[#efefef] bg-white hover:bg-[#fcfcfc] transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
            >
              <div className="w-7 h-7 rounded-full bg-[#F5A623] text-white text-xs font-bold flex items-center justify-center overflow-hidden shrink-0">
                {user?.avatar ? (
                  <img src={user.avatar} alt={user.fullName} className="w-full h-full object-cover" />
                ) : (
                  getInitials(user?.fullName || 'Guest')
                )}
              </div>
              <span className="hidden md:inline text-[13px] font-medium text-[#1a1a1a] max-w-[120px] truncate">
                {user?.fullName || 'Guest'}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#666666] transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${
                  dropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Dropdown Menu (200px width, animated translateY(-10px)->0, opacity 0->1) */}
            <div
              role="menu"
              className={`absolute right-0 top-[calc(100%+8px)] w-[200px] bg-white rounded-[12px] border border-[#efefef] shadow-[0_12px_32px_rgba(0,0,0,0.14)] py-1.5 z-50 transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${
                dropdownOpen
                  ? 'opacity-100 translate-y-0 pointer-events-auto'
                  : 'opacity-0 -translate-y-[10px] pointer-events-none'
              }`}
            >
              <div className="px-3 py-2 border-b border-[#efefef]">
                <p className="text-[13px] font-semibold text-[#1a1a1a] truncate">
                  {user?.fullName || 'Guest Passenger'}
                </p>
                <p className="text-[11px] text-[#666666] truncate">
                  {user?.mobileNumber || user?.email || portalLabel}
                </p>
              </div>

              {user ? (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDropdownOpen(false);
                      navigate(profileTo);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-[#1a1a1a] hover:bg-[#fcfcfc] transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
                  >
                    <UserRound className="w-3 h-3 text-[#666666]" />
                    <span>Profile Settings</span>
                  </button>

                  <div className="my-1 border-t border-[#efefef]" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogoutClick}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-[#666666] hover:text-[#ef4444] hover:bg-red-50/60 transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>Logout</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setDropdownOpen(false);
                    navigate(loginTo);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-[#F5A623] hover:bg-[#FFF5E0] transition-colors duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]"
                >
                  <LogIn className="w-3 h-3" />
                  <span>Login / Sign Up</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Body Split below 64px Fixed Header */}
      <div className="pt-16 flex flex-1 min-h-screen">
        {/* Mobile Drawer Backdrop */}
        <div
          className={`fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] transition-opacity duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] lg:hidden ${
            mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />

        {/* Collapsible Sidebar (80px collapsed <-> 260px expanded, #fcfcfc bg) */}
        <aside
          className={`fixed top-0 lg:top-16 bottom-0 left-0 z-50 lg:z-30 bg-[#fcfcfc] border-r border-[#efefef] flex flex-col transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${
            mobileOpen ? 'translate-x-0 w-[260px]' : '-translate-x-full lg:translate-x-0'
          } ${collapsed ? 'lg:w-[80px]' : 'lg:w-[260px]'}`}
        >
          {/* Mobile Drawer Header */}
          <div className="h-16 px-4 flex items-center justify-between border-b border-[#efefef] lg:hidden">
            <div className="flex items-center gap-2.5">
              <img src="/logo.png" alt="YatraLive" className="h-8 w-8 rounded-[8px] object-contain" />
              <span className="text-sm font-bold text-[#1A1A1A]">{portalLabel}</span>
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-[8px] text-[#666666] hover:text-[#1a1a1a]"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto" aria-label={`${portalLabel} navigation`}>
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                title={collapsed ? label : undefined}
                className={({ isActive }) =>
                  `group flex items-center gap-3 px-3 py-2.5 rounded-[8px] text-[14px] font-medium transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] min-h-[44px] ${
                    collapsed ? 'lg:justify-center lg:px-0' : ''
                  } ${
                    isActive
                      ? 'bg-[#FFF5E0] text-[#E09612] font-semibold'
                      : 'text-[#64748B] hover:bg-black/[0.03] hover:text-[#1A1A1A]'
                  }`
                }
              >
                <Icon className="w-6 h-6 shrink-0" />
                <span className={`${collapsed ? 'lg:hidden' : 'inline'} truncate`}>{label}</span>
              </NavLink>
            ))}
          </nav>

          {/* Bottom Collapse Toggle with Top Border */}
          <div className="hidden lg:block p-3 border-t border-[#efefef]">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-[13px] font-medium text-[#666666] hover:text-[#1a1a1a] hover:bg-black/[0.03] transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${
                collapsed ? 'justify-center px-0' : ''
              }`}
            >
              {collapsed ? (
                <ChevronsRight className="w-5 h-5 shrink-0" />
              ) : (
                <>
                  <ChevronsLeft className="w-5 h-5 shrink-0" />
                  <span>Collapse Sidebar</span>
                </>
              )}
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main
          className={`flex-1 min-w-0 bg-[#F9FAFB] transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${
            collapsed ? 'lg:pl-[80px]' : 'lg:pl-[260px]'
          }`}
        >
          <div className="p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
