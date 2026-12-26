import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, useSearchParams } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { LocationProvider } from './context/LocationContext';
import ProtectedRoute from './routes/ProtectedRoute';
import DriverLayout from './layouts/DriverLayout';
import PassengerLayout from './layouts/PassengerLayout';

const Home = lazy(() => import('./pages/Home'));
const NotFound = lazy(() => import('./pages/NotFound'));

const DriverLogin = lazy(() => import('./pages/auth/DriverLogin'));
const DriverSignup = lazy(() => import('./pages/auth/DriverSignup'));
const PassengerLogin = lazy(() => import('./pages/auth/PassengerLogin'));
const PassengerSignup = lazy(() => import('./pages/auth/PassengerSignup'));

function RoleAwareLogin() {
  const [searchParams] = useSearchParams();
  const role = (searchParams.get('role') || '').toLowerCase();
  if (role === 'driver') {
    return <DriverLogin />;
  }
  return <PassengerLogin />;
}

const DriverDashboard = lazy(() => import('./pages/driver/DriverDashboard'));
const MyBuses = lazy(() => import('./pages/driver/MyBuses'));
const AddBus = lazy(() => import('./pages/driver/AddBus'));
const RoutesList = lazy(() => import('./pages/driver/RoutesList'));
const CreateRoute = lazy(() => import('./pages/driver/CreateRoute'));
const RoutePreview = lazy(() => import('./pages/driver/RoutePreview'));
const ActiveTrip = lazy(() => import('./pages/driver/ActiveTrip'));
const DriverPickupRequests = lazy(() => import('./pages/driver/PickupRequests'));
const TripHistory = lazy(() => import('./pages/driver/TripHistory'));

const PassengerDashboard = lazy(() => import('./pages/passenger/PassengerDashboard'));
const AvailableBuses = lazy(() => import('./pages/passenger/AvailableBuses'));
const LiveTracking = lazy(() => import('./pages/passenger/LiveTracking'));
const PassengerPickupRequests = lazy(() => import('./pages/passenger/PassengerPickupRequests'));
const TrackingHistory = lazy(() => import('./pages/passenger/TrackingHistory'));

const ProfilePage = lazy(() => import('./pages/common/ProfilePage'));

function PageFallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center text-sm text-[#64748B]">
      Loading...
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <LocationProvider>
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route path="/" element={<Home />} />

                {/* Auth Routes */}
                <Route path="/login" element={<RoleAwareLogin />} />
                <Route path="/driver/login" element={<DriverLogin />} />
                <Route path="/driver/signup" element={<DriverSignup />} />
                <Route path="/passenger/login" element={<PassengerLogin />} />
                <Route path="/passenger/signup" element={<PassengerSignup />} />

                {/* Driver Protected Routes */}
                <Route
                  path="/driver"
                  element={
                    <ProtectedRoute allowedRoles={['DRIVER']}>
                      <DriverLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route path="dashboard" element={<DriverDashboard />} />
                  <Route path="buses" element={<MyBuses />} />
                  <Route path="buses/add" element={<AddBus />} />
                  <Route path="routes" element={<RoutesList />} />
                  <Route path="routes/create" element={<CreateRoute />} />
                  <Route path="routes/:id/preview" element={<RoutePreview />} />
                  <Route path="active-trip" element={<ActiveTrip />} />
                  <Route path="pickup-requests" element={<DriverPickupRequests />} />
                  <Route path="history" element={<TripHistory />} />
                  <Route path="profile" element={<ProfilePage />} />
                </Route>

                {/* Passenger Public & Protected Routes */}
                <Route path="/passenger" element={<PassengerLayout />}>
                  <Route path="dashboard" element={<PassengerDashboard />} />
                  <Route path="search" element={<PassengerDashboard />} />
                  <Route path="available-buses" element={<AvailableBuses />} />
                  <Route path="live-tracking" element={<LiveTracking />} />
                  <Route path="live-tracking/:tripId" element={<LiveTracking />} />
                  <Route
                    path="pickup-requests"
                    element={
                      <ProtectedRoute allowedRoles={['PASSENGER']}>
                        <PassengerPickupRequests />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="history"
                    element={
                      <ProtectedRoute allowedRoles={['PASSENGER']}>
                        <TrackingHistory />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="profile"
                    element={
                      <ProtectedRoute allowedRoles={['PASSENGER']}>
                        <ProfilePage />
                      </ProtectedRoute>
                    }
                  />
                </Route>

                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </LocationProvider>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
