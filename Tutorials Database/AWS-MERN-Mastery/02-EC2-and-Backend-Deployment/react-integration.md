# Module 02: EC2 & Backend Deployment — React Integration

Connecting a React frontend to a Node.js API running on EC2.

## 1. Axios API Client with Auth

```javascript
// src/api/client.js
import axios from 'axios';

const client = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3000',
  timeout: 30000,
  withCredentials: false,
});

// Attach JWT on every request
client.interceptors.request.use(config => {
  const token = sessionStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
}, error => Promise.reject(error));

// Handle 401 — token refresh or redirect to login
let isRefreshing = false;
let refreshQueue = [];

client.interceptors.response.use(
  response => response,
  async error => {
    const original = error.config;

    if (error.response?.status === 401 &&
        error.response?.data?.code === 'TOKEN_EXPIRED' &&
        !original._retry) {

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          refreshQueue.push({ resolve, reject });
        }).then(token => {
          original.headers.Authorization = `Bearer ${token}`;
          return client(original);
        });
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        const { data } = await axios.post(
          `${process.env.REACT_APP_API_URL}/api/auth/refresh`,
          { refreshToken }
        );

        sessionStorage.setItem('accessToken', data.accessToken);
        refreshQueue.forEach(p => p.resolve(data.accessToken));
        refreshQueue = [];
        isRefreshing = false;

        original.headers.Authorization = `Bearer ${data.accessToken}`;
        return client(original);
      } catch (refreshError) {
        refreshQueue.forEach(p => p.reject(refreshError));
        refreshQueue = [];
        isRefreshing = false;
        sessionStorage.clear();
        localStorage.removeItem('refreshToken');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default client;
```

## 2. API Service Modules

```javascript
// src/api/users.js
import client from './client';

export const usersApi = {
  register: (data) => client.post('/api/users/register', data),
  login: (data) => client.post('/api/users/login', data),
  getProfile: () => client.get('/api/users/profile'),
  updateProfile: (data) => client.put('/api/users/profile', data),
  deleteAccount: () => client.delete('/api/users/account'),
};

// src/api/uploads.js
export const uploadsApi = {
  getPresignedUrl: (data) => client.post('/api/uploads/presign', data),
  confirmUpload: (data) => client.post('/api/uploads/confirm', data),
};
```

## 3. Auth Context

```jsx
// src/context/AuthContext.jsx
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { usersApi } from '../api/users';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Re-hydrate on page load
  useEffect(() => {
    const token = sessionStorage.getItem('accessToken');
    if (!token) { setLoading(false); return; }

    usersApi.getProfile()
      .then(res => setUser(res.data.user))
      .catch(() => {
        sessionStorage.clear();
        localStorage.removeItem('refreshToken');
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await usersApi.login({ email, password });
    sessionStorage.setItem('accessToken', data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    sessionStorage.clear();
    localStorage.removeItem('refreshToken');
    setUser(null);
  }, []);

  const register = useCallback(async (name, email, password) => {
    const { data } = await usersApi.register({ name, email, password });
    sessionStorage.setItem('accessToken', data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    setUser(data.user);
    return data.user;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, register }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
```

## 4. Protected Route Component

```jsx
// src/components/ProtectedRoute.jsx
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute({ children, requiredRole }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}
```

## 5. Login Page

```jsx
// src/pages/LoginPage.jsx
import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.error ||
        err.response?.status === 429 ? 'Too many attempts. Try again in 15 minutes.' :
        'Login failed. Check your credentials.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white rounded-xl shadow-sm p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Sign in</h1>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-4 text-sm text-center text-gray-600">
          No account? <Link to="/register" className="text-blue-600 hover:underline">Create one</Link>
        </p>
      </div>
    </div>
  );
}
```

## 6. API Health Check Hook

```jsx
// src/hooks/useApiHealth.js
import { useState, useEffect } from 'react';
import axios from 'axios';

export function useApiHealth() {
  const [health, setHealth] = useState({ status: 'checking', db: null, uptime: null });

  useEffect(() => {
    axios.get(`${process.env.REACT_APP_API_URL}/health`)
      .then(res => setHealth(res.data))
      .catch(() => setHealth({ status: 'unreachable' }));
  }, []);

  return health;
}

// Usage in a status page:
// const health = useApiHealth();
// <span>{health.status === 'healthy' ? '🟢 API Online' : '🔴 API Offline'}</span>
```
