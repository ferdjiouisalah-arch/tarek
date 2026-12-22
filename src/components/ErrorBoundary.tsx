import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
    let display = error.message || 'حدث خطأ غير متوقع';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; path?: string };
      if (parsed?.error) {
        display = parsed.path ? `${parsed.error} (${parsed.path})` : parsed.error;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: display };
  }

  componentDidCatch(error: Error): void {
    console.error('Application error boundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center p-6 bg-[#edf1ed] text-[#1c2820]"
        >
          <div className="soft-surface max-w-md w-full p-7 text-center space-y-4">
            <div className="mx-auto w-14 h-14 rounded-2xl flex items-center justify-center bg-[#f5e1e1] text-[#801f1f]">
              <AlertTriangle size={26} />
            </div>
            <h1 className="text-lg font-extrabold">تعذّر إكمال العملية</h1>
            <p className="text-sm text-[#4a5d52] break-words leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="soft-btn soft-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold"
            >
              <RotateCcw size={16} />
              <span>إعادة تحميل التطبيق</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
