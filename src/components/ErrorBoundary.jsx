import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, info: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    this.setState({ error, info });
    console.error("Uncaught error in UI:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 24 }}>
          <h2 style={{ color: "var(--ksrtc-red)" }}>Something went wrong</h2>
          <p style={{ color: "var(--text-secondary)" }}>The app encountered an unexpected error. You can reload to try again.</p>
          <div style={{ marginTop: 12 }}>
            <button onClick={() => window.location.reload()} className="btn-primary">Reload</button>
          </div>
          <details style={{ marginTop: 12 }}>
            <summary>Technical details</summary>
            <pre style={{ whiteSpace: "pre-wrap", fontSize: 12 }}>{String(this.state.error)}</pre>
            {this.state.info && <pre style={{ whiteSpace: "pre-wrap", fontSize: 12 }}>{String(this.state.info.componentStack)}</pre>}
          </details>
        </div>
      );
    }
    return this.props.children;
  }
}
