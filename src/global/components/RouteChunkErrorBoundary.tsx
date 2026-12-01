import React, { Component, type ErrorInfo, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { AlertTriangle, RefreshCw, RotateCw } from "lucide-react";
import { isDynamicImportError, resetFailedLazyModules } from "@/global/utils/lazyWithRetry";

interface RouteChunkErrorBoundaryInnerProps {
  resetKey: string;
  children: ReactNode;
}

interface RouteChunkErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  retryCount: number;
}

class RouteChunkErrorBoundaryInner extends Component<
  RouteChunkErrorBoundaryInnerProps,
  RouteChunkErrorBoundaryState
> {
  state: RouteChunkErrorBoundaryState = {
    hasError: false,
    error: null,
    retryCount: 0,
  };

  static getDerivedStateFromError(error: Error): Partial<RouteChunkErrorBoundaryState> {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[RouteChunkErrorBoundary] Route module failed:", error, info);
  }

  componentDidUpdate(prevProps: RouteChunkErrorBoundaryInnerProps): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      resetFailedLazyModules();
      this.setState((prev) => ({
        hasError: false,
        error: null,
        retryCount: prev.retryCount + 1,
      }));
    }
  }

  private handleRetry = (): void => {
    resetFailedLazyModules();
    this.setState((prev) => ({
      hasError: false,
      error: null,
      retryCount: prev.retryCount + 1,
    }));
  };

  render(): ReactNode {
    if (this.state.hasError) {
      const isChunkError = isDynamicImportError(this.state.error);
      const title = isChunkError ? "Gagal Memuat Modul Halaman" : "Terjadi Kesalahan Tampilan";
      const description = isChunkError
        ? "Modul halaman gagal diunduh karena koneksi terputus, pembaruan aset server, atau cache Vite yang kedaluwarsa."
        : "Komponen halaman mengalami kesalahan tak terduga saat dirender.";

      return (
        <div
          role="alert"
          className="min-h-screen flex items-center justify-center bg-background text-foreground p-6"
        >
          <div className="max-w-md w-full rounded-xl border border-border bg-card p-6 text-center space-y-4 shadow-sm">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-semibold text-foreground">{title}</h1>
              <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
            </div>
            {this.state.error?.message && (
              <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-left">
                <p className="text-xs font-mono text-destructive break-all">
                  {this.state.error.message}
                </p>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleRetry}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>Coba Muat Ulang Modul</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-accent transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Muat Ulang Halaman</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return <React.Fragment key={this.state.retryCount}>{this.props.children}</React.Fragment>;
  }
}

/** Route-level error boundary with location-aware auto-reset and lazy module retry recovery. */
export function RouteChunkErrorBoundary({ children }: { children: ReactNode }) {
  const location = useLocation();
  const resetKey = `${location.pathname}${location.search}`;

  return <RouteChunkErrorBoundaryInner resetKey={resetKey}>{children}</RouteChunkErrorBoundaryInner>;
}
