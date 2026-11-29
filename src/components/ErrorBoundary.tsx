import React from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'अप्रत्याशित तकनीकी त्रुटि हुई है।',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Dashly UI ErrorBoundary caught error:', error, info.componentStack);
  }

  override render() {
    if (this.state.hasError) {
      let friendlyMsg = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; path?: string };
        if (parsed?.error) {
          friendlyMsg = `${parsed.error}${parsed.path ? ` (${parsed.path})` : ''}`;
        }
      } catch {
        // Not JSON
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-emerald-50 p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border-2 border-amber-300 shadow-xl p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-black text-slate-900">
              सिस्टम सुरक्षा या लोडिंग त्रुटि
            </h2>
            <p className="text-xs text-slate-600 break-words bg-slate-50 p-3 rounded-xl border border-slate-200">
              {friendlyMsg}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black shadow-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>ऐप पुनः लोड करें (Reload)</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
