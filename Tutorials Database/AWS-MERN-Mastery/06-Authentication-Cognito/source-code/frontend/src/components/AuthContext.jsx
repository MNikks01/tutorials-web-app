/**
 * React Auth Context — Cognito Authentication
 * Module 06: Authentication with Cognito
 *
 * Manages: login, logout, register, token refresh, user state
 */

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const API = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const AuthContext = createContext(null);

// ============================================================
// Token Storage Helpers
// ============================================================

const storage = {
  setTokens: (tokens) => {
    sessionStorage.setItem('accessToken', tokens.accessToken);
    sessionStorage.setItem('idToken', tokens.idToken);
    // Refresh token in localStorage so it persists across tabs
    localStorage.setItem('refreshToken', tokens.refreshToken);
  },
  getAccessToken: () => sessionStorage.getItem('accessToken'),
  getIdToken: () => sessionStorage.getItem('idToken'),
  getRefreshToken: () => localStorage.getItem('refreshToken'),
  clear: () => {
    sessionStorage.removeItem('accessToken');
    sessionStorage.removeItem('idToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('userEmail');
  },
  setEmail: (email) => localStorage.setItem('userEmail', email),
  getEmail: () => localStorage.getItem('userEmail'),
};

// ============================================================
// Axios Instance with Auto Token Refresh
// ============================================================

export const api = axios.create({ baseURL: API });

api.interceptors.request.use((config) => {
  const token = storage.getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach(({ resolve, reject }) =>
    error ? reject(error) : resolve(token)
  );
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;

    if (error.response?.status === 401 && !original._retry) {
      if (error.response.data?.code === 'TOKEN_EXPIRED') {
        original._retry = true;

        if (isRefreshing) {
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          }).then((token) => {
            original.headers.Authorization = `Bearer ${token}`;
            return api(original);
          });
        }

        isRefreshing = true;

        try {
          const refreshToken = storage.getRefreshToken();
          const email = storage.getEmail();

          if (!refreshToken || !email) throw new Error('No refresh token');

          const { data } = await axios.post(`${API}/auth/refresh`, {
            refreshToken,
            email,
          });

          storage.setTokens(data);
          processQueue(null, data.accessToken);

          original.headers.Authorization = `Bearer ${data.accessToken}`;
          return api(original);
        } catch (refreshError) {
          processQueue(refreshError, null);
          storage.clear();
          window.location.href = '/login';
          return Promise.reject(refreshError);
        } finally {
          isRefreshing = false;
        }
      }
    }

    return Promise.reject(error);
  }
);

// ============================================================
// Auth Provider Component
// ============================================================

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load user on app start
  useEffect(() => {
    const initAuth = async () => {
      const accessToken = storage.getAccessToken();
      if (accessToken) {
        try {
          const { data } = await api.get('/auth/me');
          setUser(data.user);
        } catch {
          storage.clear();
        }
      }
      setLoading(false);
    };
    initAuth();
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    setError(null);
    const { data } = await api.post('/auth/register', { name, email, password });
    return data; // Returns { userId, confirmed: false, codeDelivery }
  }, []);

  const confirmEmail = useCallback(async ({ email, code }) => {
    const { data } = await api.post('/auth/confirm', { email, code });
    return data;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    setError(null);
    const { data } = await api.post('/auth/login', { email, password });
    storage.setTokens(data);
    storage.setEmail(email);

    // Fetch user profile
    const { data: userData } = await api.get('/auth/me');
    setUser(userData.user);
    return userData.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore errors on logout
    }
    storage.clear();
    setUser(null);
  }, []);

  const forgotPassword = useCallback(async (email) => {
    await api.post('/auth/forgot-password', { email });
  }, []);

  const confirmForgotPassword = useCallback(async ({ email, code, newPassword }) => {
    await api.post('/auth/confirm-forgot-password', { email, code, newPassword });
  }, []);

  const changePassword = useCallback(async ({ oldPassword, newPassword }) => {
    await api.post('/auth/change-password', { oldPassword, newPassword });
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      error,
      isAuthenticated: !!user,
      register,
      confirmEmail,
      login,
      logout,
      forgotPassword,
      confirmForgotPassword,
      changePassword,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

// ============================================================
// ProtectedRoute component
// ============================================================

import { Navigate, useLocation } from 'react-router-dom';

export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div>Loading...</div>;
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
}
