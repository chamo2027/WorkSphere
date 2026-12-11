import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authAPI, userAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('worksphere_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('worksphere_token') || null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('worksphere_token')));

  const persistSession = useCallback((nextToken, nextUser) => {
    setToken(nextToken);
    setUser(nextUser);
    localStorage.setItem('worksphere_token', nextToken);
    localStorage.setItem('worksphere_user', JSON.stringify(nextUser));
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('worksphere_token');
    localStorage.removeItem('worksphere_user');
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!localStorage.getItem('worksphere_token')) {
      setLoading(false);
      return null;
    }
    try {
      const data = await userAPI.getProfile();
      setUser(data.user);
      localStorage.setItem('worksphere_user', JSON.stringify(data.user));
      return data.user;
    } catch {
      logout();
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    if (token) {
      refreshProfile();
    } else {
      setLoading(false);
    }
  }, [token, refreshProfile]);

  const login = async (credentials) => {
    const data = await authAPI.login(credentials);
    persistSession(data.token, data.user);
    return data.user;
  };

  const register = async (payload) => {
    const data = await authAPI.register(payload);
    persistSession(data.token, data.user);
    return data.user;
  };

  const updateUserLocal = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('worksphere_user', JSON.stringify(updatedUser));
  };

  const isAdmin = user?.role === 'Administrator';
  const isManager = user?.role === 'Project Manager' || isAdmin;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        isAdmin,
        isManager,
        login,
        register,
        logout,
        refreshProfile,
        updateUserLocal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
