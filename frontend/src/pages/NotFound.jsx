import { Link } from 'react-router-dom';
import { BusFront } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col items-center justify-center p-6 text-center">
      <div className="w-12 h-12 rounded-xl bg-[#EAF2FF] text-[#1677FF] flex items-center justify-center mb-4">
        <BusFront className="w-6 h-6" />
      </div>
      <h1 className="text-3xl font-semibold text-[#0F172A]">Page Not Found</h1>
      <p className="mt-2 text-sm text-[#64748B] max-w-md">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#1677FF] text-white text-sm font-semibold hover:bg-[#0958D9]"
      >
        Back to Home
      </Link>
    </div>
  );
}
