import { Link } from 'react-router-dom';

export default function AuthLayout({ children, title, subtitle }) {
  return (
    <div className="min-h-screen bg-[#F9FAFB] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-flex items-center gap-2.5 text-[#1A1A1A] hover:opacity-90">
          <img
            src="/logo.png"
            alt="YatraLive logo"
            className="w-11 h-11 rounded-xl object-contain bg-white border border-[#E2E8F0] p-0.5 shadow-xs"
          />
          <span className="text-lg font-semibold tracking-tight">YatraLive</span>
        </Link>
        <h1 className="mt-6 text-2xl font-semibold text-[#1A1A1A]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-[#64748B]">{subtitle}</p>}
      </div>

      <div className="mt-7 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-7 px-6 sm:px-8 rounded-xl border border-[#E2E8F0] shadow-xs">
          {children}
        </div>
      </div>
    </div>
  );
}
