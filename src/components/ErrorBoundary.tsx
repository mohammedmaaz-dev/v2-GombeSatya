import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('GombeSatya ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F6F2] flex items-center justify-center px-6">
          <div className="max-w-lg w-full bg-white border border-[#E4E0D8] rounded-xl p-8">
            <h1 className="font-display text-2xl text-[#1E1B18] mb-2">Something went wrong</h1>
            <p className="text-sm text-[#635B53] mb-6 leading-relaxed">
              The interface encountered an unexpected error. Your saved records remain safe. Please reload to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#1B4D3E] text-white rounded-lg hover:bg-[#143B2F] transition-colors"
            >
              Reload GombeSatya
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
