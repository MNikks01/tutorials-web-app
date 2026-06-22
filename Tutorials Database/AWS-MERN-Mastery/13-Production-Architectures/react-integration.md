# Module 13 — Production Architectures: React Integration

## Environment-Aware API Client

```javascript
// src/lib/api.js
// Handles different base URLs per architecture/environment
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 30000,
});

// Attach Cognito token to every request
api.interceptors.request.use(async (config) => {
  try {
    const token = localStorage.getItem('access_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch {
    // localStorage unavailable — gracefully skip
  }
  return config;
});

// Handle 401 — redirect to login
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('access_token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
```

---

## Multi-Tenant Context Provider

```jsx
// src/context/TenantContext.jsx
import { createContext, useContext, useEffect, useState } from 'react';
import api from '../lib/api';

const TenantContext = createContext(null);

export function TenantProvider({ children }) {
  const [tenant, setTenant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/tenants/me')
      .then(res => setTenant(res.data))
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <TenantContext.Provider value={{ tenant, loading, error }}>
      {children}
    </TenantContext.Provider>
  );
}

export const useTenant = () => useContext(TenantContext);
```

---

## Architecture Status Dashboard Component

```jsx
// src/components/SystemStatus.jsx
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

const STATUS_COLORS = {
  healthy:   'bg-green-100 text-green-800',
  degraded:  'bg-yellow-100 text-yellow-800',
  unhealthy: 'bg-red-100 text-red-800',
};

export default function SystemStatus() {
  const { data, isLoading, error } = useQuery({
    queryKey:  ['system-health'],
    queryFn:   () => api.get('/health/deep').then(r => r.data),
    refetchInterval: 30000,    // Poll every 30 seconds
    retry:     2,
  });

  if (isLoading) return <div className="text-sm text-gray-500">Checking system health...</div>;
  if (error)     return <div className="text-sm text-red-500">Health check unavailable</div>;

  return (
    <div className="rounded-lg border p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-900">System Status</h3>
        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[data.status] || STATUS_COLORS.degraded}`}>
          {data.status}
        </span>
      </div>

      <div className="space-y-1">
        {Object.entries(data.checks || {}).map(([name, check]) => (
          <div key={name} className="flex items-center justify-between text-xs">
            <span className="text-gray-600 capitalize">{name}</span>
            <div className="flex items-center gap-2">
              {check.latencyMs && (
                <span className="text-gray-400">{check.latencyMs}ms</span>
              )}
              <span className={`w-2 h-2 rounded-full ${check.status === 'healthy' ? 'bg-green-500' : 'bg-red-500'}`} />
            </div>
          </div>
        ))}
      </div>

      <div className="text-xs text-gray-400">
        Uptime: {Math.floor(data.uptime / 3600)}h {Math.floor((data.uptime % 3600) / 60)}m
      </div>
    </div>
  );
}
```

---

## Deployment Version Display

```jsx
// src/components/AppVersion.jsx
// Shows current deployment version — useful for verifying deploys
export default function AppVersion() {
  const version  = import.meta.env.VITE_APP_VERSION || 'dev';
  const commitSha = import.meta.env.VITE_COMMIT_SHA || 'local';

  return (
    <div className="text-xs text-gray-400 font-mono">
      v{version} ({commitSha.slice(0, 7)})
    </div>
  );
}

// In vite.config.js:
// define: {
//   'import.meta.env.VITE_APP_VERSION': JSON.stringify(process.env.npm_package_version),
//   'import.meta.env.VITE_COMMIT_SHA': JSON.stringify(process.env.COMMIT_SHA || 'local'),
// }
```

---

## Feature Flags from SSM (Multi-Architecture Support)

```jsx
// src/hooks/useFeatureFlag.js
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

// Backend route: GET /api/config/features — reads SSM parameters
export function useFeatureFlag(flagName) {
  const { data } = useQuery({
    queryKey:  ['feature-flags'],
    queryFn:   () => api.get('/config/features').then(r => r.data),
    staleTime: 5 * 60 * 1000,   // Cache flags for 5 minutes
  });

  return data?.[flagName] === 'true';
}

// Usage:
// const showNewUI = useFeatureFlag('new-ui');
// if (showNewUI) return <NewComponent />;
// return <OldComponent />;
```

---

## Error Boundary with Tenant Context

```jsx
// src/components/TenantErrorBoundary.jsx
import { Component } from 'react';

export class TenantErrorBoundary extends Component {
  state = { hasError: false, errorId: null };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    const errorId = crypto.randomUUID();
    this.setState({ errorId });

    // Report to backend with tenant context
    fetch('/api/frontend-errors', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        errorId,
        message:    error.message,
        stack:      error.stack,
        component:  info.componentStack,
        url:        window.location.href,
        timestamp:  new Date().toISOString(),
      }),
    }).catch(() => {});
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="max-w-md p-6 text-center">
            <h1 className="text-xl font-semibold text-gray-900 mb-2">Something went wrong</h1>
            <p className="text-gray-600 text-sm mb-4">
              We've been notified. Error ID: <code className="font-mono text-xs">{this.state.errorId}</code>
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm hover:bg-blue-700"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
```
