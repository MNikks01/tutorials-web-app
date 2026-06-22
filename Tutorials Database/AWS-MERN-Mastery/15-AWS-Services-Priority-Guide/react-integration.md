# Module 15 — AWS Services Priority Guide: React Patterns Reference

## React + AWS Service Integration Map

```
AWS Service          React Integration Pattern
─────────────────────────────────────────────
Cognito              → useAuth hook, JWT in localStorage/memory
S3 (presigned)       → XHR with progress tracking, 3-step flow
CloudFront           → VITE_API_URL env var, long cache for /assets/*
DynamoDB (via API)   → React Query with optimistic updates
Socket.io + Redis    → useEffect + socket connection + room join
CloudWatch           → ErrorBoundary reports to /api/frontend-errors
SSM (feature flags)  → useFeatureFlag hook polling /api/config/features
```

---

## Universal React Patterns

### API Client (axios with auth)

```javascript
// src/lib/api.js — used in every project
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('access_token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;
```

### React Query Setup

```jsx
// src/main.jsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime:    5 * 60 * 1000,   // Data fresh for 5 minutes by default
      retry:        2,
      refetchOnWindowFocus: true,
    },
    mutations: {
      retry: 0,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  );
}
```

### Vite Environment Variables

```javascript
// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Split vendor chunk for better caching
        manualChunks: {
          vendor: ['react', 'react-dom'],
          query:  ['@tanstack/react-query'],
          router: ['react-router-dom'],
        }
      }
    }
  },
  define: {
    // Inject git SHA for version display
    'import.meta.env.VITE_COMMIT_SHA': JSON.stringify(process.env.COMMIT_SHA || 'local'),
  }
});
```

---

## Service-Specific React Patterns

### Cognito Authentication

```jsx
// src/components/Login.jsx
export default function Login() {
  const [email, setEmail]     = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]     = useState(null);
  const { login }             = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // In production: Cognito Hosted UI (OAuth flow) is preferred
      // For custom UI: call your backend which calls cognito-identity-provider
      const { data } = await api.post('/auth/login', { email, password });
      login(data.accessToken);
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-sm mx-auto mt-20 space-y-4">
      <h1 className="text-2xl font-bold">Sign in</h1>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      <input type="email" value={email} onChange={e => setEmail(e.target.value)}
        placeholder="Email" required className="w-full border rounded px-3 py-2" />
      <input type="password" value={password} onChange={e => setPassword(e.target.value)}
        placeholder="Password" required className="w-full border rounded px-3 py-2" />
      <button type="submit" className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700">
        Sign in
      </button>
    </form>
  );
}
```

### S3 File Upload with Progress

```jsx
// src/components/S3Upload.jsx — reusable across all projects
export function S3Upload({ accept = '*', onComplete }) {
  const [progress, setProgress] = useState(0);
  const [status, setStatus]     = useState('idle');

  const upload = async (file) => {
    setStatus('presigning');

    // Step 1: Get presigned URL
    const { data } = await api.post('/files/presign', {
      fileName: file.name,
      fileType: file.type,
      fileSize: file.size,
    });

    // Step 2: Upload to S3 with progress tracking
    setStatus('uploading');
    await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.upload.onprogress = (e) => setProgress(Math.round(e.loaded / e.total * 100));
      xhr.onload  = () => xhr.status === 200 ? resolve() : reject(new Error('Upload failed'));
      xhr.onerror = () => reject(new Error('Network error'));
      xhr.open('PUT', data.uploadUrl);
      xhr.setRequestHeader('Content-Type', file.type);
      xhr.send(file);
    });

    // Step 3: Confirm
    setStatus('confirming');
    const { data: confirmed } = await api.post(`/files/${data.fileId}/confirm`);

    setStatus('done');
    onComplete?.(confirmed);
  };

  return (
    <div className="space-y-2">
      <input type="file" accept={accept} onChange={e => upload(e.target.files[0])}
        disabled={status !== 'idle' && status !== 'done'} />
      {status === 'uploading' && (
        <div className="bg-gray-200 rounded-full h-2">
          <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${progress}%` }} />
        </div>
      )}
      {status === 'done' && <p className="text-green-600 text-sm">Upload complete!</p>}
    </div>
  );
}
```

### Error Boundary (Mandatory for Production)

```jsx
// src/components/ErrorBoundary.jsx — wrap entire app
import { Component } from 'react';
import api from '../lib/api';

export class ErrorBoundary extends Component {
  state = { hasError: false, errorId: null };
  static getDerivedStateFromError() { return { hasError: true }; }

  componentDidCatch(error, info) {
    const errorId = crypto.randomUUID();
    this.setState({ errorId });
    api.post('/frontend-errors', {
      errorId, message: error.message, stack: error.stack,
      component: info.componentStack, url: window.location.href,
    }).catch(() => {});
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="p-8 text-center">
        <h2 className="text-lg font-semibold">Something went wrong</h2>
        <p className="text-sm text-gray-500 mt-2">Error ID: {this.state.errorId}</p>
        <button onClick={() => window.location.reload()}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded">Reload</button>
      </div>
    );
  }
}
```
