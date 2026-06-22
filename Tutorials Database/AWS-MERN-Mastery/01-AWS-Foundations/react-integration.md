# Module 01: AWS Foundations — React Integration

How AWS foundation concepts surface in React applications.

## 1. Environment Variables — Separating Config from Code

React (Create React App / Vite) exposes env vars prefixed with `REACT_APP_` or `VITE_` at build time.

```bash
# .env.development
REACT_APP_API_URL=http://localhost:3000
REACT_APP_AWS_REGION=us-east-1
REACT_APP_S3_BUCKET_NAME=myapp-uploads-dev

# .env.production
REACT_APP_API_URL=https://api.myapp.com
REACT_APP_AWS_REGION=us-east-1
REACT_APP_S3_BUCKET_NAME=myapp-uploads-prod
REACT_APP_CLOUDFRONT_URL=https://d1234.cloudfront.net
```

```javascript
// src/config/aws.js — single source of truth for AWS config
export const awsConfig = {
  region: process.env.REACT_APP_AWS_REGION || 'us-east-1',
  apiUrl: process.env.REACT_APP_API_URL,
  s3BucketName: process.env.REACT_APP_S3_BUCKET_NAME,
  cloudfrontUrl: process.env.REACT_APP_CLOUDFRONT_URL,
};

// Validate at startup — catch misconfigured deployments immediately
const REQUIRED_VARS = ['REACT_APP_API_URL', 'REACT_APP_AWS_REGION'];
REQUIRED_VARS.forEach(varName => {
  if (!process.env[varName]) {
    console.error(`Missing required env var: ${varName}`);
  }
});
```

**Critical rule:** Never put `AWS_ACCESS_KEY_ID` or `AWS_SECRET_ACCESS_KEY` in React env vars. They ship inside your JavaScript bundle and are visible to anyone who opens DevTools. React apps should call your Node.js backend, which uses the IAM role.

## 2. API Client — Centralized Axios Configuration

```javascript
// src/api/client.js
import axios from 'axios';
import { awsConfig } from '../config/aws';

const apiClient = axios.create({
  baseURL: awsConfig.apiUrl,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach auth token to every request
apiClient.interceptors.request.use(config => {
  const token = sessionStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally
apiClient.interceptors.response.use(
  response => response,
  async error => {
    if (error.response?.status === 401) {
      sessionStorage.clear();
      localStorage.removeItem('refreshToken');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default apiClient;
```

## 3. Environment Indicator Component

```jsx
// src/components/EnvBadge.jsx
// Shows current environment in dev — prevents accidental prod actions

const EnvBadge = () => {
  const env = process.env.NODE_ENV;
  const apiUrl = process.env.REACT_APP_API_URL || '';

  if (env === 'production') return null;

  const isProdApi = apiUrl.includes('api.myapp.com');

  return (
    <div style={{
      position: 'fixed',
      bottom: 8,
      right: 8,
      padding: '4px 8px',
      borderRadius: 4,
      fontSize: 11,
      fontFamily: 'monospace',
      backgroundColor: isProdApi ? '#dc2626' : '#16a34a',
      color: 'white',
      zIndex: 9999,
    }}>
      {isProdApi ? '⚠ PROD API' : `${env} → ${apiUrl}`}
    </div>
  );
};

export default EnvBadge;
// Add to App.jsx: <EnvBadge />
```

## 4. AWS Region Display Utility

```jsx
// src/utils/awsRegions.js
// Human-readable region names for UIs

const AWS_REGIONS = {
  'us-east-1': 'US East (N. Virginia)',
  'us-east-2': 'US East (Ohio)',
  'us-west-1': 'US West (N. California)',
  'us-west-2': 'US West (Oregon)',
  'eu-west-1': 'Europe (Ireland)',
  'eu-central-1': 'Europe (Frankfurt)',
  'ap-southeast-1': 'Asia Pacific (Singapore)',
  'ap-northeast-1': 'Asia Pacific (Tokyo)',
  'ap-south-1': 'Asia Pacific (Mumbai)',
};

export const getRegionLabel = (regionCode) =>
  AWS_REGIONS[regionCode] || regionCode;

// Usage in a settings page:
// <p>Data stored in: {getRegionLabel(awsConfig.region)}</p>
```

## 5. React Query + API Client Pattern

```jsx
// src/hooks/useApi.js
// Custom hook wrapping React Query with the API client

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../api/client';
import { toast } from 'react-hot-toast';

// Generic GET hook
export function useGet(key, url, options = {}) {
  return useQuery({
    queryKey: Array.isArray(key) ? key : [key],
    queryFn: () => apiClient.get(url).then(r => r.data),
    staleTime: 1000 * 60 * 5, // 5 minutes
    ...options,
  });
}

// Generic mutation hook with toast feedback
export function useMutate(method, url, options = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data) => apiClient[method](url, data).then(r => r.data),
    onSuccess: (data) => {
      if (options.invalidates) {
        options.invalidates.forEach(key => queryClient.invalidateQueries({ queryKey: [key] }));
      }
      if (options.successMessage) toast.success(options.successMessage);
      options.onSuccess?.(data);
    },
    onError: (error) => {
      const message = error.response?.data?.error || error.message || 'Something went wrong';
      toast.error(message);
      options.onError?.(error);
    },
  });
}

// Example usage:
// const { data: projects, isLoading } = useGet('projects', '/api/projects');
// const createProject = useMutate('post', '/api/projects', {
//   invalidates: ['projects'],
//   successMessage: 'Project created!',
// });
```

## 6. Build-Time Region Validation

```javascript
// scripts/validate-env.js — run before build
// node scripts/validate-env.js

const required = {
  production: [
    'REACT_APP_API_URL',
    'REACT_APP_AWS_REGION',
    'REACT_APP_CLOUDFRONT_URL',
  ],
  staging: [
    'REACT_APP_API_URL',
    'REACT_APP_AWS_REGION',
  ],
  development: [],
};

const env = process.env.NODE_ENV || 'development';
const missing = (required[env] || []).filter(v => !process.env[v]);

if (missing.length > 0) {
  console.error('❌ Missing required environment variables:');
  missing.forEach(v => console.error(`   ${v}`));
  process.exit(1);
}

console.log(`✅ All required env vars present for ${env}`);
```

Add to package.json:
```json
{
  "scripts": {
    "prebuild": "node scripts/validate-env.js",
    "build": "react-scripts build"
  }
}
```

## 7. CloudFront URL Helper

```javascript
// src/utils/assets.js
// Generate correct asset URLs — CloudFront in prod, S3/local in dev

const CLOUDFRONT_URL = process.env.REACT_APP_CLOUDFRONT_URL;
const S3_BUCKET = process.env.REACT_APP_S3_BUCKET_NAME;
const REGION = process.env.REACT_APP_AWS_REGION;

export function getAssetUrl(s3Key) {
  if (CLOUDFRONT_URL) {
    return `${CLOUDFRONT_URL}/${s3Key}`;
  }
  // Fallback to S3 direct URL (dev/staging without CloudFront)
  return `https://${S3_BUCKET}.s3.${REGION}.amazonaws.com/${s3Key}`;
}

// Usage:
// <img src={getAssetUrl(`avatars/${user.id}.jpg`)} alt="avatar" />
// <video src={getAssetUrl(`videos/${video.key}`)} />
```
