import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  fetchMeApi,
  loginAdminApi,
  loginUserApi,
  logoutApi,
  registerUserApi,
} from '../services/api';

const AuthContext = createContext(null);

const TOKEN_KEY = 'aurelle_token';
const USER_KEY = 'aurelle_user';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => window.localStorage.getItem(TOKEN_KEY) || '');
  const [user, setUser] = useState(() => {
    try {
      const raw = window.localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [initializing, setInitializing] = useState(Boolean(window.localStorage.getItem(TOKEN_KEY)));

  const persistSession = useCallback((newToken, newUser) => {
    window.localStorage.setItem(TOKEN_KEY, newToken);
    window.localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  }, []);

  const clearSession = useCallback(() => {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
    setToken('');
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const activeToken = window.localStorage.getItem(TOKEN_KEY);
    if (!activeToken) {
      setInitializing(false);
      return null;
    }
    try {
      const profile = await fetchMeApi(activeToken);
      window.localStorage.setItem(USER_KEY, JSON.stringify(profile));
      setUser(profile);
      return profile;
    } catch {
      clearSession();
      return null;
    } finally {
      setInitializing(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const register = async (fullName, email, password) => {
    const res = await registerUserApi({ full_name: fullName, email, password });
    persistSession(res.access_token, res.user);
    return res.user;
  };

  const login = async (email, password) => {
    const res = await loginUserApi({ email, password });
    persistSession(res.access_token, res.user);
    return res.user;
  };

  const loginAdmin = async (email, password) => {
    const res = await loginAdminApi({ email, password });
    persistSession(res.access_token, res.user);
    return res.user;
  };

  const logout = async () => {
    try {
      if (token) {
        await logoutApi();
      }
    } catch {
      // Ignore network errors during logout cleanup
    } finally {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        initializing,
        isAuthenticated: Boolean(token && user),
        isAdmin: user?.role === 'admin',
        register,
        login,
        loginAdmin,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
