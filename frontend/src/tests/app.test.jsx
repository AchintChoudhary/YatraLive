import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import Home from '../pages/Home';
import DriverLogin from '../pages/auth/DriverLogin';
import { AuthContext } from '../context/AuthContext';
import { geoJsonToLeafletPositions, formatDistance, formatRouteTitle } from '../utils/formatters';

function renderWithAuth(ui, authOverrides = {}) {
  const value = {
    user: null,
    loading: false,
    isAuthenticated: false,
    login: vi.fn(),
    googleLogin: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    setUser: vi.fn(),
    ...authOverrides,
  };
  return render(
    <GoogleOAuthProvider clientId="test-client-id">
      <MemoryRouter>
        <AuthContext.Provider value={value}>{ui}</AuthContext.Provider>
      </MemoryRouter>
    </GoogleOAuthProvider>,
  );
}

describe('Frontend Core Components & Utilities', () => {
  it('renders Home landing page with interactive stepper and no Admin links', () => {
    renderWithAuth(<Home />);
    expect(
      screen.getByRole('heading', { name: /The Smarter Way to Travel by Local Bus/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Find My Bus/i }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('link', { name: /Driver Portal/i }).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/Local Bus Cities Served/i)).toBeNull();
    expect(screen.queryByText(/Admin/i)).toBeNull();

    // Interactive stepper switches active step explanation
    fireEvent.click(screen.getByRole('button', { name: /Add Bus Details/i }));
    expect(screen.getByText(/Register Your Local Bus/i)).toBeInTheDocument();
  });

  it('toggles password visibility on DriverLogin', () => {
    renderWithAuth(<DriverLogin />);
    const toggleBtn = screen.getByRole('button', { name: /Show password/i });
    const passwordInput = screen.getByPlaceholderText('••••••••');
    expect(passwordInput).toHaveAttribute('type', 'password');
    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
  });

  it('converts GeoJSON LineString and MultiLineString [lng, lat] to Leaflet [lat, lng]', () => {
    const line = geoJsonToLeafletPositions({
      type: 'LineString',
      coordinates: [
        [75.8577, 22.7196],
        [75.7849, 23.1765],
      ],
    });
    expect(line).toEqual([
      [
        [22.7196, 75.8577],
        [23.1765, 75.7849],
      ],
    ]);

    const multi = geoJsonToLeafletPositions({
      type: 'MultiLineString',
      coordinates: [[[75.8, 22.7], [75.9, 22.8]]],
    });
    expect(multi).toEqual([[[22.7, 75.8], [22.8, 75.9]]]);
    expect(formatDistance(1500)).toBe('1.5 km');
    expect(
      formatRouteTitle({
        routeName: '',
        startLocation: { name: 'Indore' },
        destination: { name: 'Ujjain' },
      }),
    ).toBe('Indore → Ujjain');
  });
});
