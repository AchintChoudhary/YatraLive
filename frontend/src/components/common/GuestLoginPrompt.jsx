import { Link } from 'react-router-dom';
import { LogIn } from 'lucide-react';

export default function GuestLoginPrompt({
  pageTitle,
  pageSubtitle,
  icon: Icon,
  heading,
  description,
  loginTo = '/login?role=passenger',
}) {
  return (
    <div className="space-y-5 animate-enter-up">
      <div>
        <h1 className="text-2xl font-semibold text-[#1A1A1A]">{pageTitle}</h1>
        {pageSubtitle && <p className="text-sm text-[#64748B] mt-0.5">{pageSubtitle}</p>}
      </div>

      <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center space-y-3">
        {Icon && (
          <div className="w-12 h-12 rounded-full bg-[#FFF5E0] text-[#F5A623] flex items-center justify-center mx-auto">
            <Icon className="w-6 h-6" />
          </div>
        )}
        <h2 className="text-base font-semibold text-[#1A1A1A]">{heading}</h2>
        <p className="text-sm text-[#64748B] max-w-md mx-auto">{description}</p>
        <div className="pt-1">
          <Link
            to={loginTo}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#F5A623] hover:bg-[#E09612] text-white text-sm font-semibold transition-all duration-150 ease-out active:scale-[0.98]"
          >
            <LogIn className="w-4 h-4" />
            Login / Sign Up
          </Link>
        </div>
      </div>
    </div>
  );
}
