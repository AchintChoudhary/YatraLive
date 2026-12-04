import { Link, Navigate } from 'react-router-dom';
import {
  BusFront,
  UserRound,
  MapPin,
  Clock,
  ShieldCheck,
  Navigation,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export default function LandingPage() {
  const { user, isAuthenticated, loading } = useAuth();

  if (!loading && isAuthenticated) {
    return (
      <Navigate
        to={user.role === 'DRIVER' ? '/driver/dashboard' : '/passenger/dashboard'}
        replace
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#1677FF] text-white flex items-center justify-center">
              <BusFront className="w-5 h-5" />
            </div>
            <span className="text-base sm:text-lg font-semibold text-[#0F172A]">
              Real-Time Public Transport
            </span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/passenger/login"
              className="px-3.5 py-2 rounded-lg text-sm font-medium text-[#0F172A] hover:bg-slate-100"
            >
              Passenger Login
            </Link>
            <Link
              to="/driver/login"
              className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-[#1677FF] text-white hover:bg-[#0958D9]"
            >
              Driver Login
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EAF2FF] text-[#1677FF] text-xs font-semibold mb-5">
              <Navigation className="w-3.5 h-3.5" />
              Live GPS Bus Tracking for Local & Intercity Routes
            </div>

            <h1 className="text-3xl sm:text-5xl font-semibold text-[#0F172A] tracking-tight leading-tight">
              Real-Time Public Transport Tracking System
            </h1>

            <p className="mt-4 text-base sm:text-lg text-[#64748B] leading-relaxed">
              Bus drivers share verified live GPS locations along confirmed road routes, while
              passengers discover approaching buses at intermediate stops, view road-based arrival
              estimates, and track buses live on an interactive map.
            </p>

            {/* Primary Role CTAs */}
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/passenger/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#1677FF] text-white font-semibold text-base hover:bg-[#0958D9] transition-colors min-h-[48px]"
              >
                <UserRound className="w-5 h-5" />
                Continue as Passenger
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                to="/driver/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-white border border-[#CBD5E1] text-[#0F172A] font-semibold text-base hover:bg-slate-50 transition-colors min-h-[48px]"
              >
                <BusFront className="w-5 h-5 text-[#1677FF]" />
                Continue as Driver
                <ArrowRight className="w-4 h-4 text-[#64748B]" />
              </Link>
            </div>

            <div className="mt-4 flex items-center justify-center gap-6 text-sm text-[#64748B]">
              <Link to="/passenger/signup" className="hover:text-[#1677FF] underline underline-offset-4">
                New Passenger Sign Up
              </Link>
              <Link to="/driver/signup" className="hover:text-[#1677FF] underline underline-offset-4">
                Register as Driver
              </Link>
            </div>
          </div>

          {/* How Live Bus Tracking Works */}
          <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-6">
              <div className="w-10 h-10 rounded-lg bg-[#EAF2FF] text-[#1677FF] flex items-center justify-center mb-4">
                <MapPin className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Direction-Aware Route Matching
              </h2>
              <p className="mt-2 text-sm text-[#64748B] leading-relaxed">
                Search from intermediate towns or stops along a route. Only buses travelling in your
                direction that have not passed your pickup point are shown.
              </p>
            </div>

            <div className="bg-white rounded-xl border border-[#E2E8F0] p-6">
              <div className="w-10 h-10 rounded-lg bg-[#EAF2FF] text-[#1677FF] flex items-center justify-center mb-4">
                <Clock className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Road-Based Arrival Estimates
              </h2>
              <p className="mt-2 text-sm text-[#64748B] leading-relaxed">
                ETAs are calculated from remaining road distance along the confirmed route geometry,
                accounting for stop dwell times and tracking freshness.
              </p>
            </div>

            <div className="bg-white rounded-xl border border-[#E2E8F0] p-6">
              <div className="w-10 h-10 rounded-lg bg-[#EAF2FF] text-[#1677FF] flex items-center justify-center mb-4">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Truthful Freshness & Safety
              </h2>
              <p className="mt-2 text-sm text-[#64748B] leading-relaxed">
                Stale GPS signals are never displayed as live. Flexible roadside pickups require
                driver confirmation and clear boarding awareness.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-[#E2E8F0] py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <p>Real-Time Public Transport Tracking System — Local & Intercity Bus Platform</p>
          <p>Maps powered by Geoapify &amp; OpenStreetMap</p>
        </div>
      </footer>
    </div>
  );
}
