# Module 05: Databases — React Integration

React doesn't talk to RDS or DynamoDB directly. It calls your Express API, which does the database work. This module covers the React patterns for that API integration.

## 1. Generic API Client with Error Handling

```javascript
// src/api/client.js
import axios from 'axios';

const apiClient = axios.create({
  baseURL: process.env.REACT_APP_API_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

let isRefreshing = false;
let queue = [];

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

apiClient.interceptors.response.use(
  response => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          queue.push({ resolve, reject });
        }).then(token => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return apiClient(originalRequest);
        });
      }
      originalRequest._retry = true;
      isRefreshing = true;
      try {
        const refresh = localStorage.getItem('refreshToken');
        const { data } = await axios.post(`${process.env.REACT_APP_API_URL}/api/auth/refresh`, { refresh });
        localStorage.setItem('accessToken', data.accessToken);
        queue.forEach(p => p.resolve(data.accessToken));
        queue = [];
        originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
        return apiClient(originalRequest);
      } catch (err) {
        queue.forEach(p => p.reject(err));
        queue = [];
        localStorage.clear();
        window.location.href = '/login';
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
```

## 2. React Query Hooks for Database Operations

```javascript
// src/hooks/useUsers.js
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../api/client';

// Fetch paginated users (maps to SQL: SELECT * FROM users LIMIT x OFFSET y)
export function useUsers({ page = 1, limit = 20, search = '' } = {}) {
  return useQuery({
    queryKey: ['users', { page, limit, search }],
    queryFn: () =>
      apiClient.get('/api/users', { params: { page, limit, search } }).then(r => r.data),
    keepPreviousData: true,  // Smooth pagination (don't show loading between pages)
    staleTime: 30 * 1000,    // Consider fresh for 30 seconds
  });
}

// Fetch a single user
export function useUser(userId) {
  return useQuery({
    queryKey: ['users', userId],
    queryFn: () => apiClient.get(`/api/users/${userId}`).then(r => r.data.user),
    enabled: !!userId,
  });
}

// Create a user
export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userData) => apiClient.post('/api/users', userData).then(r => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });
}

// Update a user (optimistic update)
export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, updates }) =>
      apiClient.patch(`/api/users/${id}`, updates).then(r => r.data),
    onMutate: async ({ id, updates }) => {
      await queryClient.cancelQueries({ queryKey: ['users', id] });
      const prev = queryClient.getQueryData(['users', id]);
      queryClient.setQueryData(['users', id], old => ({ ...old, ...updates }));
      return { prev };
    },
    onError: (err, { id }, context) => {
      queryClient.setQueryData(['users', id], context.prev);
    },
    onSettled: (data, err, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['users', id] });
    },
  });
}
```

## 3. Paginated Data Table Component

```jsx
// src/components/UsersTable.jsx
import { useState } from 'react';
import { useUsers, useUpdateUser } from '../hooks/useUsers';

export default function UsersTable() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const { data, isLoading, isError, error } = useUsers({ page, limit: 20, search });
  const updateUser = useUpdateUser();

  if (isLoading) return <TableSkeleton rows={10} cols={4} />;
  if (isError) return <ErrorMessage message={error.response?.data?.error || error.message} />;

  const { users = [], pagination = {} } = data || {};

  return (
    <div className="space-y-4">
      {/* Search */}
      <input
        type="text"
        placeholder="Search users..."
        value={search}
        onChange={e => { setSearch(e.target.value); setPage(1); }}
        className="w-full px-4 py-2 border rounded-lg"
      />

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left">Name</th>
              <th className="px-4 py-3 text-left">Email</th>
              <th className="px-4 py-3 text-left">Role</th>
              <th className="px-4 py-3 text-left">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users.map(user => (
              <tr key={user.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">{user.name}</td>
                <td className="px-4 py-3">{user.email}</td>
                <td className="px-4 py-3">
                  <select
                    value={user.role}
                    onChange={e => updateUser.mutate({ id: user.id, updates: { role: e.target.value } })}
                    className="border rounded px-2 py-1 text-sm"
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </td>
                <td className="px-4 py-3 text-gray-500">
                  {new Date(user.createdAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <Pagination
        current={page}
        total={pagination.pages || 1}
        onChange={setPage}
      />
    </div>
  );
}

function TableSkeleton({ rows, cols }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="grid gap-4 animate-pulse"
          style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {Array.from({ length: cols }).map((_, j) => (
            <div key={j} className="h-6 bg-gray-200 rounded" />
          ))}
        </div>
      ))}
    </div>
  );
}

function ErrorMessage({ message }) {
  return (
    <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
      <p className="text-red-800 font-medium">Failed to load users</p>
      <p className="text-red-600 text-sm mt-1">{message}</p>
    </div>
  );
}

function Pagination({ current, total, onChange }) {
  if (total <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-2">
      <button onClick={() => onChange(current - 1)} disabled={current === 1}
        className="px-3 py-1 border rounded disabled:opacity-40">
        ←
      </button>
      <span className="text-sm text-gray-600">Page {current} of {total}</span>
      <button onClick={() => onChange(current + 1)} disabled={current === total}
        className="px-3 py-1 border rounded disabled:opacity-40">
        →
      </button>
    </div>
  );
}
```

## 4. Database Health Indicator

```jsx
// src/components/DbHealthStatus.jsx
import { useQuery } from '@tanstack/react-query';
import apiClient from '../api/client';

export default function DbHealthStatus() {
  const { data, isLoading } = useQuery({
    queryKey: ['health/db'],
    queryFn: () => apiClient.get('/api/health').then(r => r.data),
    refetchInterval: 30000,  // Check every 30s
    retry: false,
  });

  if (isLoading) return <span className="text-gray-400 text-xs">Checking...</span>;

  const allHealthy = data?.services && Object.values(data.services).every(s => s === 'ok');

  return (
    <div className="flex items-center gap-1 text-xs">
      <span className={`w-2 h-2 rounded-full ${allHealthy ? 'bg-green-500' : 'bg-red-500'}`} />
      <span className={allHealthy ? 'text-green-700' : 'text-red-700'}>
        {allHealthy ? 'All systems operational' : 'Service degraded'}
      </span>
    </div>
  );
}
```
