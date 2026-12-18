import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsedMessage = error.message || 'An unexpected error occurred.';
    try {
      const info = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (info && typeof info.error === 'string') {
        parsedMessage = `${info.error}${info.path ? ` (${info.operationType ?? 'op'} ${info.path})` : ''}`;
      }
    } catch {
      // Standard Error message
    }
    return { hasError: true, message: parsedMessage };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ABBAS AUTO ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-white border border-[#E2E7F0] p-6 shadow-sm text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#E85A50]/12 text-[#E85A50] mx-auto flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#14182B]">
              حدث خطأ غير متوقع · Une erreur est survenue
            </h1>
            <p className="text-xs text-[#5A657D] mt-2 leading-relaxed break-words">
              {this.state.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E223D] hover:bg-[#192A57] text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>إعادة تحميل التطبيق · Recharger</span>
          </button>
        </div>
      </div>
    );
  }
}
