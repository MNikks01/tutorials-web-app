# Module 11: DevOps & CI/CD — React Integration

## Frontend Deploy Pipeline

```yaml
# .github/workflows/deploy-frontend.yml
name: Deploy Frontend

on:
  push:
    branches: [main]
    paths:
      - 'frontend/**'
      - '.github/workflows/deploy-frontend.yml'

permissions:
  id-token: write
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest

    defaults:
      run:
        working-directory: frontend

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
          cache-dependency-path: frontend/package-lock.json

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm test -- --run   # Vitest: run once (not watch mode)

      - name: Build
        env:
          VITE_API_URL: https://api.yourdomain.com
          VITE_APP_VERSION: ${{ github.sha }}
        run: npm run build

      - name: Configure AWS
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::${{ secrets.AWS_ACCOUNT_ID }}:role/github-actions-deploy
          aws-region: us-east-1

      - name: Deploy to S3
        run: |
          # Sync with cache-busting headers
          # Assets (hashed filenames): 1 year cache
          aws s3 sync dist/assets s3://${{ secrets.FRONTEND_BUCKET }}/assets \
            --cache-control "public, max-age=31536000, immutable" \
            --delete

          # HTML files: no cache (always serve latest)
          aws s3 sync dist s3://${{ secrets.FRONTEND_BUCKET }} \
            --exclude "assets/*" \
            --cache-control "no-cache, no-store, must-revalidate" \
            --delete

      - name: Invalidate CloudFront
        run: |
          aws cloudfront create-invalidation \
            --distribution-id ${{ secrets.CLOUDFRONT_DISTRIBUTION_ID }} \
            --paths "/*"

      - name: Verify deployment
        run: |
          sleep 15   # Wait for CloudFront propagation
          STATUS=$(curl -s -o /dev/null -w "%{http_code}" https://yourdomain.com)
          [ "$STATUS" = "200" ] || { echo "Verification failed: $STATUS"; exit 1; }
          echo "Frontend deployed successfully"
```

## Environment-Aware Vite Config

```javascript
// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: mode !== 'production',   // Source maps in staging, not prod
    rollupOptions: {
      output: {
        // Chunk splitting for better caching
        manualChunks: {
          vendor:   ['react', 'react-dom'],
          router:   ['react-router-dom'],
          query:    ['@tanstack/react-query'],
        },
      },
    },
  },
  server: {
    proxy: {
      '/api': 'http://localhost:5000',   // Proxy API calls in dev
    },
  },
}));
```

## Version Display (Show Build Info in UI)

```jsx
// src/components/AppVersion.jsx
// VITE_APP_VERSION is set to the git SHA during CI build
const version = import.meta.env.VITE_APP_VERSION?.slice(0, 7) || 'dev';
const buildDate = import.meta.env.VITE_BUILD_DATE || 'local';

export function AppVersion() {
  return (
    <span className="text-xs text-gray-400" title={`Build: ${version} | ${buildDate}`}>
      v{version}
    </span>
  );
}
```

In workflow, add:
```yaml
- name: Build
  env:
    VITE_APP_VERSION: ${{ github.sha }}
    VITE_BUILD_DATE: ${{ github.event.head_commit.timestamp }}
  run: npm run build
```

## Vitest Config for CI

```javascript
// vitest.config.js
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    coverage: {
      reporter: ['text', 'lcov'],
      exclude: ['node_modules/', 'src/test/'],
    },
  },
});
```

```javascript
// src/test/setup.js
import '@testing-library/jest-dom';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => cleanup());
```
