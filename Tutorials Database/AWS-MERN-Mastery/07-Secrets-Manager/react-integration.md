# Module 07: Secrets Manager — React Integration

React code runs in the browser and must **never** have direct access to Secrets Manager. All secret access happens server-side. This module covers the patterns for safely surfacing non-sensitive config from your backend to React.

## 1. Public Config Endpoint

```javascript
// backend: routes/config.js
const router = require('express').Router();

// Return only non-sensitive, client-safe config
// Secrets Manager data never leaves the server
router.get('/public', (req, res) => {
  res.json({
    stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY, // Public key, safe to expose
    featureFlags: {
      darkMode: process.env.FEATURE_DARK_MODE === 'true',
      betaSignup: process.env.FEATURE_BETA_SIGNUP === 'true',
    },
    region: process.env.AWS_REGION,
  });
});

module.exports = router;
```

```jsx
// frontend: src/hooks/useAppConfig.js
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

export function useAppConfig() {
  return useQuery({
    queryKey: ['app-config'],
    queryFn: () => axios.get(`${process.env.REACT_APP_API_URL}/api/config/public`).then(r => r.data),
    staleTime: 10 * 60 * 1000, // Config rarely changes — cache 10 minutes
    retry: 3,
  });
}
```

## 2. Feature Flag Component

```jsx
// src/components/FeatureFlag.jsx
import { useAppConfig } from '../hooks/useAppConfig';

/**
 * Renders children only when a named feature flag is enabled.
 * Flags are loaded from your Express API, which reads from SSM/Secrets Manager.
 *
 * Usage: <FeatureFlag name="betaSignup"><BetaSignupForm /></FeatureFlag>
 */
export default function FeatureFlag({ name, fallback = null, children }) {
  const { data: config, isLoading } = useAppConfig();

  if (isLoading) return null;
  if (!config?.featureFlags?.[name]) return fallback;
  return children;
}
```

## 3. Stripe Integration (Public Key from Config)

```jsx
// src/components/PaymentForm.jsx
import { loadStripe } from '@stripe/stripe-js';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { useAppConfig } from '../hooks/useAppConfig';
import apiClient from '../api/client';

function CheckoutForm({ onSuccess }) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setLoading(true);
    try {
      // Server creates PaymentIntent (uses secret key from Secrets Manager)
      const { data } = await apiClient.post('/api/payments/intent', { amount: 1000 });

      // Client confirms with publishable key
      const { error } = await stripe.confirmCardPayment(data.clientSecret, {
        payment_method: { card: elements.getElement(CardElement) }
      });

      if (error) throw error;
      onSuccess();
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <CardElement className="p-3 border rounded-lg" />
      <button disabled={loading || !stripe}
        className="w-full bg-blue-600 text-white py-2 rounded-lg">
        {loading ? 'Processing…' : 'Pay $10.00'}
      </button>
    </form>
  );
}

export default function PaymentForm({ onSuccess }) {
  const { data: config } = useAppConfig();

  if (!config?.stripePublishableKey) return <div>Loading...</div>;

  const stripePromise = loadStripe(config.stripePublishableKey);
  return (
    <Elements stripe={stripePromise}>
      <CheckoutForm onSuccess={onSuccess} />
    </Elements>
  );
}
```

## 4. Environment Validation at Build Time

```javascript
// scripts/validate-env.js — run as prebuild hook
const required = [
  'REACT_APP_API_URL',
  'REACT_APP_CDN_URL',
];

const missing = required.filter(key => !process.env[key]);
if (missing.length > 0) {
  console.error('Missing required environment variables:', missing.join(', '));
  process.exit(1);
}
console.log('Environment variables validated ✓');
```

`package.json`:
```json
{
  "scripts": {
    "prebuild": "node scripts/validate-env.js",
    "build": "react-scripts build"
  }
}
```

## Key Rule

**Never put in React env vars:**
- AWS credentials (`REACT_APP_AWS_ACCESS_KEY_ID`) → visible in bundle
- Database passwords → browser has no business with these  
- Stripe secret key → publishable key only in React
- JWT signing secrets → verification happens server-side
- Any `sk_*`, `secret_*`, or `password_*` values

**Safe in React env vars:**
- `REACT_APP_API_URL` → your own API endpoint
- `REACT_APP_CDN_URL` → CloudFront domain
- `REACT_APP_COGNITO_CLIENT_ID` → no-secret app client ID (public)
- `REACT_APP_COGNITO_USER_POOL_ID` → public pool ID
