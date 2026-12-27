import { Link } from 'react-router-dom';

export default function AuthLayout({
  children,
  title,
  subtitle,
  portalSwitchLink = '/',
  portalSwitchLabel = 'Back to Home',
}) {
  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#1A1A1A] flex flex-col items-center justify-center py-10 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Subtle floating amber background accents */}
      <div
        className="absolute -top-24 -right-16 w-72 h-72 rounded-full bg-[#F5A623]/10 blur-3xl animate-auth-float pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-24 -left-20 w-80 h-80 rounded-full bg-[#F5A623]/8 blur-3xl animate-auth-float-slow pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="text-center space-y-3">
          <Link to="/" className="relative inline-flex items-center gap-2.5 text-[#1A1A1A] hover:opacity-90">
            <div
              className="absolute -inset-3 bg-gradient-to-tr from-[#F5A623]/20 to-transparent blur-xl rounded-full animate-auth-spin pointer-events-none"
              aria-hidden="true"
            />
            <img
              src="/logo.png"
              alt="YatraLive logo"
              className="relative w-12 h-12 rounded-xl object-contain bg-white border border-[#E2E8F0] p-1 shadow-xs animate-auth-pulse"
            />
            <span className="relative text-lg font-bold tracking-tight">
              <span className="text-[#1A1A1A]">YATRA</span>
              <span className="text-[#F5A623]">LIVE</span>
            </span>
          </Link>

          <div>
            <h1 className="font-serif-display text-3xl font-bold tracking-tight text-[#1A1A1A]">
              {title}
            </h1>
            {subtitle && <p className="mt-1.5 text-sm text-[#64748B]">{subtitle}</p>}
          </div>
        </div>

        <div className="bg-white py-7 px-6 sm:px-8 rounded-2xl border border-[#E2E8F0] shadow-[0_12px_32px_-12px_rgba(26,26,26,0.08)]">
          {children}
        </div>

        <div className="text-center text-xs text-[#64748B]">
          <Link to={portalSwitchLink} className="font-semibold text-[#F5A623] hover:underline underline-offset-4">
            {portalSwitchLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
