# Module 12: Monitoring & CloudWatch — React Integration

## Error Boundary (see nodejs-examples.md for full ErrorBoundary class)

```jsx
// src/App.jsx
import { ErrorBoundary } from './components/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <Router>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={
            // Nested error boundary — catches errors in Dashboard only
            <ErrorBoundary>
              <Dashboard />
            </ErrorBoundary>
          } />
        </Routes>
      </Router>
    </ErrorBoundary>
  );
}
```

## System Status Dashboard Component

```jsx
// src/components/SystemStatus.jsx
import { useQuery } from '@tanstack/react-query';
import apiClient from '../lib/apiClient';

function StatusDot({ healthy }) {
  return (
    <span className={`inline-block w-2 h-2 rounded-full mr-2 ${
      healthy ? 'bg-green-500' : 'bg-red-500'
    }`} />
  );
}

export function SystemStatus() {
  const { data, isError } = useQuery({
    queryKey: ['health'],
    queryFn: () => apiClient.get('/api/health').then(r => r.data),
    refetchInterval: 30_000,
    retry: 1,
  });

  const healthy = !isError && data?.status === 'healthy';

  return (
    <div className="bg-white border rounded-lg p-4 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-700 mb-3">System Status</h3>
      <div className="space-y-2">
        <div className="flex items-center text-sm">
          <StatusDot healthy={healthy} />
          <span>API</span>
          <span className="ml-auto text-gray-500">{data?.uptime ? `${Math.floor(data.uptime / 60)}m uptime` : 'unknown'}</span>
        </div>
        <div className="flex items-center text-sm">
          <StatusDot healthy={data?.services?.mongodb === 'ok'} />
          <span>Database</span>
          <span className="ml-auto text-gray-500">{data?.services?.mongodb || 'unknown'}</span>
        </div>
        <div className="flex items-center text-sm">
          <StatusDot healthy={data?.memory?.heapUsed != null} />
          <span>Memory</span>
          <span className="ml-auto text-gray-500">{data?.memory?.heapUsed || 'unknown'}</span>
        </div>
      </div>
    </div>
  );
}
```

## Performance Monitoring Hook

```javascript
// src/hooks/usePerformance.js
import { useEffect } from 'react';
import apiClient from '../lib/apiClient';

// Report Core Web Vitals and custom timings to your backend
export function usePerformance() {
  useEffect(() => {
    // Report after page is fully loaded
    if (typeof window === 'undefined') return;

    const reportMetrics = () => {
      const nav = performance.getEntriesByType('navigation')[0];
      if (!nav) return;

      const metrics = {
        pageLoadTime:     nav.loadEventEnd - nav.startTime,
        domInteractive:   nav.domInteractive - nav.startTime,
        firstContentfulPaint: null,
        largestContentfulPaint: null,
        url: window.location.pathname,
      };

      // Get paint timings
      const paints = performance.getEntriesByType('paint');
      paints.forEach(p => {
        if (p.name === 'first-contentful-paint') metrics.firstContentfulPaint = p.startTime;
      });

      // Send to backend (fire-and-forget)
      apiClient.post('/api/metrics/frontend', metrics).catch(() => {});
    };

    // Wait for page to fully load
    if (document.readyState === 'complete') {
      reportMetrics();
    } else {
      window.addEventListener('load', reportMetrics, { once: true });
    }
  }, []);
}
```

## Alerting Component (Show Users When System Degraded)

```jsx
// src/components/SystemAlert.jsx
import { useQuery } from '@tanstack/react-query';
import apiClient from '../lib/apiClient';

export function SystemAlert() {
  const { data, isError } = useQuery({
    queryKey: ['health'],
    queryFn: () => apiClient.get('/api/health').then(r => r.data),
    refetchInterval: 30_000,
    retry: false,
  });

  if (!isError && data?.status === 'healthy') return null;

  return (
    <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-4">
      <div className="flex">
        <div className="ml-3">
          <p className="text-sm text-yellow-700">
            {isError
              ? 'We\'re having trouble connecting to our servers. Some features may not work.'
              : `Service is degraded: ${data?.services?.mongodb === 'error' ? 'Database unavailable' : 'Unknown issue'}`
            }
          </p>
        </div>
      </div>
    </div>
  );
}
```

## Vite Build Performance Analysis

```bash
# Analyze bundle size (install rollup-plugin-visualizer)
npm install --save-dev rollup-plugin-visualizer

# vite.config.js
import { visualizer } from 'rollup-plugin-visualizer';

export default {
  plugins: [
    react(),
    visualizer({ open: true, gzipSize: true }),  // Opens in browser after build
  ],
};

npm run build
# Opens stats.html showing your bundle composition
```
