import { Link } from 'react-router-dom';
import { BusFront } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F9FAFB] flex flex-col items-center justify-center p-6 text-center">
      <div className="w-12 h-12 rounded-xl bg-[#FFF5E0] text-[#F5A623] flex items-center justify-center mb-4">
        <BusFront className="w-6 h-6" />
      </div>
      <h1 className="text-3xl font-semibold text-[#1A1A1A]">Page Not Found</h1>
      <p className="mt-2 text-sm text-[#64748B] max-w-md">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#F5A623] text-white text-sm font-semibold hover:bg-[#E09612]"
      >
        Back to Home
      </Link>
    </div>
  );
}
