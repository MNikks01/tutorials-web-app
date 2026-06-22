# Module 09: Serverless Lambda & API Gateway — React Integration

## API Client Setup

```javascript
// src/lib/apiClient.js
import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL, // e.g. https://api.yourdomain.com
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach Cognito access token to every request
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 — refresh token flow
apiClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    if (error.response?.status === 401) {
      // Redirect to login or trigger refresh (see Module 06 pattern)
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default apiClient;
```

## React Query Hooks

```javascript
// src/hooks/useUsers.js
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../lib/apiClient';

// --- Fetch paginated users ---
export function useUsers({ page = 1, limit = 20 } = {}) {
  return useQuery({
    queryKey: ['users', page, limit],
    queryFn: async () => {
      const { data } = await apiClient.get('/users', { params: { page, limit } });
      return data;
    },
    staleTime: 30_000,        // 30 seconds
    keepPreviousData: true,   // smooth pagination — no flicker
  });
}

// --- Fetch single user ---
export function useUser(id) {
  return useQuery({
    queryKey: ['users', id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/users/${id}`);
      return data;
    },
    enabled: !!id,
  });
}

// --- Create user ---
export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userData) => apiClient.post('/users', userData).then(r => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  });
}

// --- Update user ---
export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }) => apiClient.put(`/users/${id}`, data).then(r => r.data),
    onMutate: async ({ id, ...data }) => {
      // Optimistic update
      await queryClient.cancelQueries({ queryKey: ['users', id] });
      const previous = queryClient.getQueryData(['users', id]);
      queryClient.setQueryData(['users', id], (old) => ({ ...old, ...data }));
      return { previous };
    },
    onError: (err, { id }, context) => {
      queryClient.setQueryData(['users', id], context.previous);
    },
    onSettled: (data, err, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['users', id] });
    },
  });
}

// --- Delete user ---
export function useDeleteUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => apiClient.delete(`/users/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  });
}
```

## Users Table Component

```jsx
// src/components/UsersTable.jsx
import { useState } from 'react';
import { useUsers, useDeleteUser } from '../hooks/useUsers';

export function UsersTable() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, isFetching } = useUsers({ page, limit: 20 });
  const deleteUser = useDeleteUser();

  if (isLoading) return <div className="p-4">Loading users...</div>;
  if (isError)   return <div className="p-4 text-red-600">Failed to load users.</div>;

  const { users, pagination } = data;
  const totalPages = Math.ceil(pagination.total / pagination.limit);

  return (
    <div className="space-y-4">
      {isFetching && <div className="text-sm text-gray-500">Refreshing...</div>}

      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-gray-100">
            <th className="p-3 text-left">Name</th>
            <th className="p-3 text-left">Email</th>
            <th className="p-3 text-left">Created</th>
            <th className="p-3 text-left">Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user._id} className="border-t hover:bg-gray-50">
              <td className="p-3">{user.name}</td>
              <td className="p-3">{user.email}</td>
              <td className="p-3">{new Date(user.createdAt).toLocaleDateString()}</td>
              <td className="p-3">
                <button
                  onClick={() => {
                    if (confirm('Delete this user?')) {
                      deleteUser.mutate(user._id);
                    }
                  }}
                  disabled={deleteUser.isPending}
                  className="text-red-600 hover:text-red-800 text-sm"
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Pagination */}
      <div className="flex gap-2 items-center">
        <button
          onClick={() => setPage(p => Math.max(1, p - 1))}
          disabled={page === 1}
          className="px-3 py-1 border rounded disabled:opacity-40"
        >
          Previous
        </button>
        <span className="text-sm text-gray-600">
          Page {page} of {totalPages}
        </span>
        <button
          onClick={() => setPage(p => Math.min(totalPages, p + 1))}
          disabled={page === totalPages}
          className="px-3 py-1 border rounded disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}
```

## Environment Variables

```bash
# .env.production
VITE_API_URL=https://api.yourdomain.com

# .env.development
VITE_API_URL=http://localhost:3000
```

In development, run a local Express server instead of Lambda. The React hooks work identically — only the base URL changes.

## Local Development with Lambda (SAM CLI)

```bash
# Install SAM CLI
brew install aws/tap/aws-sam-cli

# Run Lambda locally
sam local start-api --template template.yaml --port 3001

# Point React to local Lambda
VITE_API_URL=http://localhost:3001 npm run dev
```
