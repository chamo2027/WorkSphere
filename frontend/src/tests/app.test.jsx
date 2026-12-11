import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';

describe('WorkSphere Frontend UI', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders the Landing Page with navigation CTAs', () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getAllByText(/WorkSphere/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Coordinate projects, teams, and deadlines/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Create Free Account/i })).toBeInTheDocument();
  });

  it('validates login form inputs and supports demo credential quick-fill', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Please enter both your email address and password/i
    );

    fireEvent.click(screen.getByRole('button', { name: /Project Manager/i }));
    expect(screen.getByLabelText(/Email address/i)).toHaveValue('manager@worksphere.io');
    expect(screen.getByLabelText(/Password/i)).toHaveValue('Password123!');
  });

  it('redirects unauthenticated users from protected routes to /login', () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByText(/Sign in to WorkSphere/i)).toBeInTheDocument();
  });
});
