import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('BriefReady ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#120324] px-4 text-[#f4f6f9]">
          <div className="glass-card max-w-md rounded-3xl p-8 text-center">
            <h1 className="text-xl font-bold text-[#d4ff00]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#8e9bae]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              data-testid="error-boundary-home-btn"
              aria-label="Return to BriefReady home"
              className="btn-premium mt-5 rounded-xl px-5 py-2.5 text-sm"
            >
              Back to Home
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
