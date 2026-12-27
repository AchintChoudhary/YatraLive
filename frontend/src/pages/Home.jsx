import { useState } from 'react';
import { Link } from 'react-router-dom';
import H3 from '../components/common/H3';
import { AnimatedStepper, Step } from '../components/common/AnimatedStepper';
import {
  BusFront,
  Navigation,
  Route as RouteIcon,
  UserPlus,
  CheckCircle2,
  Menu,
  X,
  ArrowRight,
  Clock,
} from 'lucide-react';

const WALKTHROUGH_STEPS = [
  {
    id: 0,
    label: 'Signup',
    title: 'Quick Role-Based Onboarding',
    description:
      'Drivers and passengers create separate accounts using their 10-digit Indian mobile number and password with secure JWT sessions.',
    highlight: 'Instant driver or passenger access',
    phoneHeader: 'Create Account',
    phoneTag: 'DRIVER • PASSENGER',
    phoneItems: [
      { label: 'Full Name', value: 'Verified Profile' },
      { label: 'Mobile Number', value: '+91 Normalized' },
      { label: 'Role Access', value: 'Driver or Passenger' },
    ],
  },
  {
    id: 1,
    label: 'Add Bus Details',
    title: 'Register Your Local Bus',
    description:
      'Each driver registers their local or private bus with a validated Indian registration plate and can update bus details between trips.',
    highlight: 'One bus per driver account',
    phoneHeader: 'My Bus Details',
    phoneTag: 'LOCAL & PRIVATE',
    phoneItems: [
      { label: 'Bus Name', value: 'Malwa Express' },
      { label: 'Plate Format', value: 'MP09AB1234' },
      { label: 'Trip Guard', value: 'Locked while active' },
    ],
  },
  {
    id: 2,
    label: 'Route Preview',
    title: 'Road Routing & Stop Snapping',
    description:
      'Build real road routes with Geoapify, add ordered intermediate stops, and choose Fixed Stops, Flexible Pickup, or Both before confirming.',
    highlight: 'Middle-of-route boarding discovery',
    phoneHeader: 'Confirmed Route',
    phoneTag: 'INDORE → UJJAIN',
    phoneItems: [
      { label: 'Start Point', value: 'Indore Junction' },
      { label: 'Intermediate Stop', value: 'Sanwer Bus Stand' },
      { label: 'Pickup Policy', value: 'Fixed & Flexible' },
    ],
  },
  {
    id: 3,
    label: 'Active Live Tracking',
    title: 'Real-Time GPS & Road ETAs',
    description:
      'Drivers stream live device GPS via watchPosition() and Socket.IO while passengers see smooth bus movement and road-based arrival estimates.',
    highlight: 'Live Socket.IO + road ETA',
    phoneHeader: 'Live Bus Tracking',
    phoneTag: 'LIVE • SOCKET.IO',
    phoneItems: [
      { label: 'Next Boarding', value: 'Sanwer (~1.2 km)' },
      { label: 'Road ETA', value: 'Approx. 8–11 min' },
      { label: 'Freshness', value: 'Real-time updates' },
    ],
  },
];

export default function Home() {
  const [activeStep, setActiveStep] = useState(3);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentStep = WALKTHROUGH_STEPS[activeStep];

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#1A1A1A] flex flex-col">
      {/* 1. Sticky Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#F1F5F9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src="/logo.png"
              alt="YatraLive logo"
              className="w-10 h-10 rounded-xl object-contain bg-white"
            />
            <span className="text-xl font-bold tracking-tight">
              <span className="text-[#1A1A1A]">YATRA</span>
              <span className="text-[#F5A623]">LIVE</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#1A1A1A]">
            <Link to="/passenger/search" className="hover:text-[#F5A623] transition-colors">
              Track Live
            </Link>
            <Link to="/login?role=driver" className="hover:text-[#F5A623] transition-colors">
              Driver Portal
            </Link>
            <Link to="/login" className="hover:text-[#F5A623] transition-colors">
              Login
            </Link>
          </nav>

          <div className="hidden md:flex items-center">
            <Link
              to="/passenger/search"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#F5A623] hover:bg-[#E09612] text-white text-sm font-semibold transition-colors shadow-xs"
            >
              Find My Bus
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-[#1A1A1A] hover:bg-[#FFF5E0]"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#F1F5F9] bg-white px-4 py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm font-medium">
              <Link
                to="/passenger/search"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-[#FFF5E0]"
              >
                Track Live
              </Link>
              <Link
                to="/login?role=driver"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-[#FFF5E0]"
              >
                Driver Portal
              </Link>
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-[#FFF5E0]"
              >
                Login
              </Link>
            </div>
            <Link
              to="/passenger/search"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#F5A623] hover:bg-[#E09612] text-white text-sm font-semibold"
            >
              Find My Bus
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* 2. Hero Section (Split 2-Column Layout) */}
        <section className="bg-white py-12 sm:py-16 lg:py-20 overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Column: Stylized Overlapping Smartphone Mockups */}
            <div className="lg:col-span-6 flex justify-center">
              <div className="relative w-full max-w-[380px] h-[420px] sm:h-[460px] flex items-center justify-center">
                {/* Soft Amber Ambient Backdrop */}
                <div className="absolute w-72 h-72 rounded-full bg-[#FFF5E0] blur-2xl opacity-90" />

                {/* Primary Phone Mockup */}
                <div className="relative z-10 w-[250px] sm:w-[270px] h-[410px] rounded-[2.2rem] border-[6px] border-[#1A1A1A] bg-white shadow-2xl overflow-hidden animate-float">
                  {/* Phone Notch & Status */}
                  <div className="h-7 bg-[#1A1A1A] flex items-center justify-center">
                    <div className="w-16 h-3 rounded-full bg-neutral-800" />
                  </div>

                  {/* Map Preview Canvas */}
                  <div className="relative h-[265px] bg-[#F9FAFB] overflow-hidden">
                    {/* Subtle Road Grid */}
                    <svg viewBox="0 0 260 260" className="w-full h-full" aria-hidden="true">
                      <path
                        d="M0 60h260M0 130h260M0 200h260M70 0v260M160 0v260"
                        stroke="#E2E8F0"
                        strokeWidth="1.5"
                      />
                      {/* Completed Route Segment */}
                      <path
                        d="M42 215 Q 90 175, 130 140"
                        fill="none"
                        stroke="#CBD5E1"
                        strokeWidth="5"
                        strokeLinecap="round"
                      />
                      {/* Active Amber Route Polyline */}
                      <path
                        d="M130 140 Q 175 105, 212 48"
                        fill="none"
                        stroke="#F5A623"
                        strokeWidth="5.5"
                        strokeLinecap="round"
                      />
                      {/* Pickup Pin */}
                      <circle cx="130" cy="140" r="7" fill="#16A34A" stroke="#FFFFFF" strokeWidth="2.5" />
                      {/* Destination Pin */}
                      <circle cx="212" cy="48" r="7" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2.5" />
                    </svg>

                    {/* Pulsing Live Bus Marker */}
                    <div
                      className="absolute"
                      style={{ left: '46%', top: '50%', transform: 'translate(-50%, -50%)' }}
                    >
                      <span className="absolute inset-0 w-7 h-7 -m-1.5 rounded-full bg-[#F5A623]/40 animate-pulse-ring" />
                      <div className="relative w-7 h-7 rounded-full bg-[#F5A623] border-2 border-white shadow-md flex items-center justify-center text-white">
                        <BusFront className="w-3.5 h-3.5" />
                      </div>
                    </div>

                    {/* Top Floating Pill */}
                    <div className="absolute top-3 left-3 right-3 bg-white/95 backdrop-blur rounded-xl border border-[#F1F5F9] px-3 py-2 shadow-xs flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#1A1A1A]">
                        Indore → Ujjain
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FFF5E0] text-[#E09612]">
                        Live GPS
                      </span>
                    </div>
                  </div>

                  {/* Phone Bottom Sheet */}
                  <div className="p-3.5 bg-white border-t border-[#F1F5F9] space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-[#1A1A1A]">Local Express</p>
                        <p className="text-[11px] text-[#64748B]">Boarding: Sanwer Stop</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-[#F5A623]">8 min</p>
                        <p className="text-[10px] text-[#64748B]">3.4 km away</p>
                      </div>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#FFF5E0] overflow-hidden">
                      <div className="w-2/3 h-full rounded-full bg-[#F5A623]" />
                    </div>
                  </div>
                </div>

                {/* Secondary Overlapping Mockup Card */}
                <div className="hidden sm:flex flex-col justify-between absolute -right-2 bottom-10 z-20 w-[168px] rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-xl animate-float-delayed">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-[#FFF5E0] text-[#F5A623] flex items-center justify-center">
                      <Navigation className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-[#1A1A1A]">Mid-Route Match</p>
                      <p className="text-[10px] text-[#64748B]">Road-based ETA</p>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1.5 text-[10px] text-[#64748B]">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
                      <span className="text-[#1A1A1A] font-medium">Sanwer Pickup</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#F5A623]" />
                      <span>Approaching Bus</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
                      <span>Ujjain Drop-off</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Headline, Copy & CTAs */}
            <div className="lg:col-span-6 space-y-6 text-center lg:text-left animate-fade-up">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFF5E0] text-[#E09612] text-xs font-semibold">
                <BusFront className="w-4 h-4" />
                Local &amp; Private Bus Tracking Platform
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#1A1A1A] tracking-tight leading-[1.15]">
                The Smarter Way to Travel by Local Bus{' '}
                <span className="block text-[#F5A623] mt-1">In Your City</span>
              </h1>

              <H3 className="text-[#F5A623] hover:text-[#E09612]" staggerMs={22}>
                Live Routes. Real ETAs. Zero Guesswork.
              </H3>

              <p className="text-base sm:text-lg text-[#64748B] max-w-xl mx-auto lg:mx-0 leading-relaxed">
                Real-time GPS tracking, accurate road ETAs, and middle-of-route bus discovery for
                local and private buses—not government buses.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-1">
                <Link
                  to="/passenger/search"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#F5A623] hover:bg-[#E09612] text-white text-sm sm:text-base font-semibold transition-colors shadow-sm"
                >
                  Find My Bus
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  to="/login?role=driver"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full border-2 border-[#1A1A1A] text-[#1A1A1A] hover:border-[#F5A623] hover:text-[#E09612] hover:bg-[#FFF5E0]/50 text-sm sm:text-base font-semibold transition-colors"
                >
                  Driver Portal
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 3. How It Works / Product Preview & Interactive AnimatedStepper */}
        <section className="bg-[#F9FAFB] border-y border-[#F1F5F9] py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            {/* Section Header */}
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <p className="text-sm font-medium text-[#64748B]">
                Live Tracking &amp; Smart Routing
              </p>
              <H3 className="text-[#F5A623] hover:text-[#E09612]">
                Local Bus Features
              </H3>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Built for intercity and local private operators—from quick registration to
                real-time route progress.
              </p>
            </div>

            {/* 2-Column Showcase: Phone Mockup + AnimatedStepper */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* Left: Dynamic Phone Visual */}
              <div className="lg:col-span-5 flex justify-center">
                <div className="w-[270px] rounded-[2rem] border-[5px] border-[#1A1A1A] bg-white shadow-lg overflow-hidden transition-all duration-300">
                  <div className="h-6 bg-[#1A1A1A] flex items-center justify-center">
                    <div className="w-12 h-2.5 rounded-full bg-neutral-800" />
                  </div>
                  <div className="p-4 space-y-3.5">
                    <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2.5">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#F5A623]">
                          {currentStep.phoneTag}
                        </p>
                        <p className="text-sm font-bold text-[#1A1A1A] mt-0.5">
                          {currentStep.phoneHeader}
                        </p>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-[#FFF5E0] text-[#F5A623] flex items-center justify-center">
                        {activeStep === 0 && <UserPlus className="w-4 h-4" />}
                        {activeStep === 1 && <BusFront className="w-4 h-4" />}
                        {activeStep === 2 && <RouteIcon className="w-4 h-4" />}
                        {activeStep === 3 && <Clock className="w-4 h-4" />}
                      </div>
                    </div>

                    <ul className="space-y-2.5">
                      {currentStep.phoneItems.map((item) => (
                        <li
                          key={item.label}
                          className="flex items-center justify-between rounded-xl bg-[#F9FAFB] border border-[#F1F5F9] px-3 py-2 text-xs"
                        >
                          <span className="text-[#64748B]">{item.label}</span>
                          <span className="font-semibold text-[#1A1A1A]">{item.value}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="rounded-xl bg-[#FFF5E0] px-3 py-2 text-[11px] font-medium text-[#1A1A1A] flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#F5A623] shrink-0" />
                      <span>{currentStep.highlight}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: AnimatedStepper Walkthrough */}
              <div className="lg:col-span-7">
                <AnimatedStepper
                  initialStep={4}
                  onStepChange={(step) => setActiveStep(step - 1)}
                  backButtonText="Back"
                  nextButtonText="Next Step"
                  completeButtonText="Get Started"
                  completedContent={({ reset }) => (
                    <div className="py-4 text-center space-y-4">
                      <div className="w-12 h-12 mx-auto rounded-full bg-[#FFF5E0] text-[#F5A623] flex items-center justify-center">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <H3 className="hover:text-[#F5A623]">Ready to Track Live!</H3>
                      <p className="text-sm text-[#64748B] max-w-md mx-auto">
                        Search approaching local buses or sign in to the Driver Portal to start
                        broadcasting live GPS updates.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                        <Link
                          to="/passenger/search"
                          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#F5A623] hover:bg-[#E09612] text-white text-sm font-semibold transition-colors"
                        >
                          Find My Bus
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveStep(0);
                            reset();
                          }}
                          className="px-5 py-2.5 rounded-full border border-[#E2E8F0] text-sm font-medium text-[#1A1A1A] hover:bg-[#F9FAFB] transition-colors"
                        >
                          Replay Steps
                        </button>
                      </div>
                    </div>
                  )}
                >
                  {WALKTHROUGH_STEPS.map((step, idx) => (
                    <Step key={step.id} label={step.label} title={step.title}>
                      <span className="inline-block mb-2 text-xs font-semibold uppercase tracking-wider text-[#F5A623]">
                        Step {idx + 1} of {WALKTHROUGH_STEPS.length}
                      </span>
                      <p className="text-sm text-[#64748B] leading-relaxed">{step.description}</p>
                      <div className="mt-4 rounded-xl bg-[#FFF5E0]/70 border border-[#F5A623]/20 px-4 py-3 flex items-center justify-between text-xs">
                        <span className="font-medium text-[#1A1A1A]">Key Capability</span>
                        <span className="font-semibold text-[#E09612]">{step.highlight}</span>
                      </div>
                    </Step>
                  ))}
                </AnimatedStepper>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Compact Single-Bar Footer */}
      <footer className="bg-[#F5A623] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm font-medium">
          <div className="flex items-center gap-2 font-bold">
            <img
              src="/logo.png"
              alt="YatraLive logo"
              className="w-6 h-6 rounded-md object-contain bg-white p-0.5"
            />
            <span>YatraLive</span>
          </div>

          <div className="flex items-center gap-5">
            <a
              href="https://github.com/achintchoudhary"
              target="_blank"
              rel="noreferrer"
              className="hover:underline underline-offset-4"
            >
              GitHub / Contact
            </a>
            <Link to="/passenger/search" className="hover:underline underline-offset-4">
              Find My Bus
            </Link>
          </div>

          <p className="text-white/95">
            &copy; {new Date().getFullYear()} YatraLive. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
