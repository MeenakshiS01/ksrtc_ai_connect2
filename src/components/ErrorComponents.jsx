import React from "react";

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({
      error,
      errorInfo
    });
    console.error("Error caught by boundary:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-red-50 border border-red-200 rounded-lg">
          <h2 className="text-lg font-bold text-red-800">Something went wrong</h2>
          <p className="text-red-700 mt-2">{this.state.error?.message}</p>
          {import.meta.env.DEV && (
            <details className="mt-4">
              <summary className="cursor-pointer text-red-600 underline">Details</summary>
              <pre className="mt-2 text-xs bg-red-100 p-2 overflow-auto">
                {this.state.errorInfo?.componentStack}
              </pre>
            </details>
          )}
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Reload Page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// API Error component
export function ApiErrorDisplay({ error, onDismiss }) {
  if (!error) return null;

  return (
    <div className="fixed top-4 right-4 bg-red-50 border border-red-300 rounded-lg p-4 shadow-lg max-w-md z-50">
      <div className="flex justify-between items-start">
        <div>
          <p className="font-semibold text-red-800">API Error</p>
          <p className="text-sm text-red-700 mt-1">{error}</p>
        </div>
        <button
          onClick={onDismiss}
          className="ml-2 text-red-600 hover:text-red-800 text-lg leading-none"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

// Loading spinner
export function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center p-4">
      <div className="animate-spin">
        <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full"></div>
      </div>
      <span className="ml-2 text-gray-600">Loading...</span>
    </div>
  );
}

// Network status indicator
export function NetworkStatus({ online }) {
  if (online) return null;

  return (
    <div className="fixed bottom-4 left-4 bg-yellow-50 border border-yellow-300 rounded-lg p-3 shadow-lg">
      <p className="text-sm text-yellow-800">
        📡 Offline - Some features may not work
      </p>
    </div>
  );
}
