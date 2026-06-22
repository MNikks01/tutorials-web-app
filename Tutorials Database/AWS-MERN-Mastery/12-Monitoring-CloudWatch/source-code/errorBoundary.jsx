// src/components/ErrorBoundary.jsx
// React Error Boundary that catches rendering errors and reports them
// to the backend for CloudWatch logging.
import { Component } from 'react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorId: null,
    };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      error,
      errorId: Math.random().toString(36).slice(2, 10),
    };
  }

  componentDidCatch(error, errorInfo) {
    this.reportError(error, errorInfo);
  }

  async reportError(error, errorInfo) {
    const payload = {
      errorId:        this.state.errorId,
      message:        error.message,
      stack:          error.stack,
      componentStack: errorInfo.componentStack,
      url:            window.location.href,
      userAgent:      navigator.userAgent,
      timestamp:      new Date().toISOString(),
      appVersion:     import.meta.env.VITE_APP_VERSION || 'unknown',
    };

    try {
      const apiUrl = import.meta.env.VITE_API_URL || '';
      await fetch(`${apiUrl}/api/errors/frontend`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload),
        // Fire and forget — don't block on response
      });
    } catch {
      // Silently ignore — error reporting must never cause secondary errors
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null, errorId: null });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { fallback: Fallback } = this.props;

    // Allow custom fallback component
    if (Fallback) {
      return <Fallback error={this.state.error} onRetry={this.handleRetry} />;
    }

    // Default fallback UI
    return (
      <div
        role="alert"
        className="min-h-[200px] flex items-center justify-center p-8"
      >
        <div className="text-center max-w-md">
          <div className="text-4xl mb-4">⚠️</div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Something went wrong
          </h2>
          <p className="text-gray-600 mb-2">
            This error has been reported automatically.
          </p>
          <p className="text-xs text-gray-400 mb-4">
            Error ID: {this.state.errorId}
          </p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={this.handleRetry}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
            >
              Try again
            </button>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50 text-sm"
            >
              Refresh page
            </button>
          </div>

          {/* Show error details in development */}
          {import.meta.env.DEV && this.state.error && (
            <details className="mt-4 text-left">
              <summary className="text-sm text-gray-500 cursor-pointer">
                Error details (dev only)
              </summary>
              <pre className="mt-2 text-xs bg-red-50 p-3 rounded overflow-auto whitespace-pre-wrap">
                {this.state.error.stack}
              </pre>
            </details>
          )}
        </div>
      </div>
    );
  }
}

// Usage:
// Wrap entire app for global error catching:
//   <ErrorBoundary>
//     <App />
//   </ErrorBoundary>
//
// Or wrap individual sections:
//   <ErrorBoundary fallback={({ onRetry }) => <button onClick={onRetry}>Retry</button>}>
//     <Dashboard />
//   </ErrorBoundary>
