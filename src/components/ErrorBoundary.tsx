import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[StoryVerse UI Error]', error, info.componentStack);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-[#FAF8FC] text-[#2A2338] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E9E2F2] rounded-2xl p-8 text-center space-y-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-[#FDF3F6] text-[#9E3254] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-[#2A2338]">
              Something interrupted your session
            </h1>
            <p className="text-sm text-[#5D5371] leading-relaxed">
              StoryVerse hit an unexpected display error. Your locally saved stories and drafts have
              not been cleared. Reloading usually restores everything cleanly.
            </p>
            <button
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 rounded-xl bg-[#734FA8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#5F3F90] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reload StoryVerse</span>
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
