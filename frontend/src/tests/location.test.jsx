import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  LocationProvider,
  isLocationFreshAndUsable,
} from '../context/LocationContext';
import LocationPermissionBanner from '../components/common/LocationPermissionBanner';
import DriverDashboard from '../pages/driver/DriverDashboard';
import { AuthContext } from '../context/AuthContext';
import { useGeolocation } from '../hooks/useGeolocation';

function mockNavigatorGeolocation({
  permission = 'prompt',
  hasPermissionsApi = true,
  isSecure = true,
} = {}) {
  Object.defineProperty(window, 'isSecureContext', {
    configurable: true,
    value: isSecure,
  });

  const statusObj = { state: permission, onchange: null };
  if (hasPermissionsApi) {
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: {
        query: vi.fn().mockResolvedValue(statusObj),
      },
    });
  } else {
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: undefined,
    });
  }

  let nextWatchId = 1;
  const geoMock = {
    getCurrentPosition: vi.fn(),
    watchPosition: vi.fn(() => nextWatchId++),
    clearWatch: vi.fn(),
  };

  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: geoMock,
  });

  return { geoMock, statusObj };
}

function StateInspector() {
  const { permissionState, isGpsUsable, currentLocation, startWatchingLocation, stopWatchingLocation } =
    useGeolocation();
  return (
    <div>
      <span data-testid="perm">{permissionState}</span>
      <span data-testid="usable">{String(isGpsUsable)}</span>
      <span data-testid="coords">
        {currentLocation ? `${currentLocation.lat},${currentLocation.lng}` : 'none'}
      </span>
      <button type="button" onClick={() => startWatchingLocation(vi.fn(), vi.fn())}>
        Start Watch
      </button>
      <button type="button" onClick={() => stopWatchingLocation()}>
        Stop Watch
      </button>
    </div>
  );
}

describe('LocationContext & Clean Permission UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });
  });

  it('validates coordinate freshness and 150m accuracy threshold internally', () => {
    const now = Date.now();
    expect(
      isLocationFreshAndUsable({ lat: 22.7196, lng: 75.8577, accuracy: 25, timestamp: now }, now),
    ).toBe(true);
    expect(
      isLocationFreshAndUsable({ lat: 22.7196, lng: 75.8577, accuracy: 200, timestamp: now }, now),
    ).toBe(false);
    expect(
      isLocationFreshAndUsable(
        { lat: 22.7196, lng: 75.8577, accuracy: 20, timestamp: now - 130000 },
        now,
      ),
    ).toBe(false);
  });

  it('shows Enable Location when prompt, hides technical badges once granted, and tracks coordinates silently', async () => {
    const { geoMock } = mockNavigatorGeolocation({ permission: 'prompt' });
    geoMock.getCurrentPosition.mockImplementation((success) => {
      success({
        coords: { latitude: 22.7196, longitude: 75.8577, accuracy: 18, speed: 0, heading: 0 },
        timestamp: Date.now(),
      });
    });

    render(
      <LocationProvider>
        <LocationPermissionBanner role="DRIVER" />
        <StateInspector />
      </LocationProvider>,
    );

    const btn = await screen.findByRole('button', { name: /Enable Location/i });
    fireEvent.click(btn);

    expect(await screen.findByTestId('usable')).toHaveTextContent('true');
    expect(screen.getByTestId('coords')).toHaveTextContent('22.7196,75.8577');
    expect(screen.queryByText(/GPS Location Active/i)).toBeNull();
    expect(screen.queryByText(/±18/i)).toBeNull();
  });

  it('automatically fetches GPS when permission is already granted', async () => {
    const { geoMock } = mockNavigatorGeolocation({ permission: 'granted' });
    geoMock.getCurrentPosition.mockImplementation((success) => {
      success({
        coords: { latitude: 22.7196, longitude: 75.8577, accuracy: 22, speed: null, heading: null },
        timestamp: Date.now(),
      });
    });

    render(
      <LocationProvider>
        <LocationPermissionBanner role="PASSENGER" />
        <StateInspector />
      </LocationProvider>,
    );

    expect(await screen.findByTestId('usable')).toHaveTextContent('true');
    expect(geoMock.getCurrentPosition).toHaveBeenCalledTimes(1);
  });

  it('handles permission denied, clears coordinates, and recovers when re-enabled', async () => {
    const { geoMock, statusObj } = mockNavigatorGeolocation({ permission: 'denied' });
    geoMock.getCurrentPosition.mockImplementation((_, error) => {
      error({ code: 1, PERMISSION_DENIED: 1, message: 'Denied' });
    });

    render(
      <LocationProvider>
        <LocationPermissionBanner role="DRIVER" />
        <StateInspector />
      </LocationProvider>,
    );

    expect(await screen.findByText(/Location permission is blocked/i)).toBeInTheDocument();
    expect(screen.getByTestId('usable')).toHaveTextContent('false');
    expect(screen.getByTestId('coords')).toHaveTextContent('none');

    geoMock.getCurrentPosition.mockImplementation((success) => {
      success({
        coords: { latitude: 22.7196, longitude: 75.8577, accuracy: 15, speed: null, heading: null },
        timestamp: Date.now(),
      });
    });

    await act(async () => {
      statusObj.state = 'granted';
      statusObj.onchange?.();
    });

    expect(await screen.findByTestId('usable')).toHaveTextContent('true');
    expect(screen.queryByText(/Location permission is blocked/i)).toBeNull();
  });

  it('supports browsers without Permissions API and detects insecure HTTP contexts', async () => {
    const { geoMock } = mockNavigatorGeolocation({ hasPermissionsApi: false });
    geoMock.getCurrentPosition.mockImplementation((success) => {
      success({
        coords: { latitude: 22.7196, longitude: 75.8577, accuracy: 12, speed: null, heading: null },
        timestamp: Date.now(),
      });
    });

    const { unmount } = render(
      <LocationProvider>
        <LocationPermissionBanner role="PASSENGER" />
        <StateInspector />
      </LocationProvider>,
    );

    const enableBtn = await screen.findByRole('button', { name: /Enable Location/i });
    fireEvent.click(enableBtn);
    expect(await screen.findByTestId('usable')).toHaveTextContent('true');
    unmount();

    mockNavigatorGeolocation({ isSecure: false });
    render(
      <LocationProvider>
        <LocationPermissionBanner role="DRIVER" />
      </LocationProvider>,
    );
    expect(await screen.findByText(/Secure connection required for location/i)).toBeInTheDocument();
  });

  it('prevents duplicate GPS watchers when startWatchingLocation is called repeatedly', async () => {
    const { geoMock } = mockNavigatorGeolocation({ permission: 'granted' });
    geoMock.getCurrentPosition.mockImplementation(() => {});

    render(
      <LocationProvider>
        <StateInspector />
      </LocationProvider>,
    );

    const startBtn = screen.getByRole('button', { name: /Start Watch/i });
    fireEvent.click(startBtn);
    fireEvent.click(startBtn);

    expect(geoMock.watchPosition).toHaveBeenCalledTimes(2);
    expect(geoMock.clearWatch).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Stop Watch/i }));
    expect(geoMock.clearWatch).toHaveBeenCalledTimes(2);
  });

  it('DriverDashboard renders cleanly without technical GPS/Online badges', async () => {
    const { geoMock } = mockNavigatorGeolocation({ permission: 'granted' });
    geoMock.getCurrentPosition.mockImplementation((success) => {
      success({
        coords: { latitude: 22.7196, longitude: 75.8577, accuracy: 15, speed: 0, heading: 0 },
        timestamp: Date.now(),
      });
    });

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{
            user: { id: 'd1', fullName: 'Driver Test', role: 'DRIVER' },
            loading: false,
            isAuthenticated: true,
          }}
        >
          <LocationProvider>
            <DriverDashboard />
          </LocationProvider>
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Welcome, Driver Test/i)).toBeInTheDocument();
    expect(screen.queryByText(/GPS:/i)).toBeNull();
    expect(screen.queryByText(/Online/i)).toBeNull();
    expect(screen.queryByText(/±15/i)).toBeNull();
  });
});
