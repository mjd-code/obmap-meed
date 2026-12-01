import { Component, Fragment, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { resetFailedLazyModules } from '@/global/utils/lazyWithRetry';

interface ChromeSurfaceErrorBoundaryProps {
  surface: string;
  itemId: string;
  children: ReactNode;
}

interface ChromeSurfaceErrorBoundaryState {
  hasError: boolean;
  message: string;
  retryCount: number;
}

/** Isolates crashing dynamic chrome or extension surfaces without crashing `/editor` (ADR-0021). */
export class ChromeSurfaceErrorBoundary extends Component<
  ChromeSurfaceErrorBoundaryProps,
  ChromeSurfaceErrorBoundaryState
> {
  state: ChromeSurfaceErrorBoundaryState = { hasError: false, message: '', retryCount: 0 };

  static getDerivedStateFromError(error: Error): Partial<ChromeSurfaceErrorBoundaryState> {
    return {
      hasError: true,
      message: error.message || 'Surface failed to render.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[ChromeSurfaceErrorBoundary:${this.props.surface}:${this.props.itemId}]`, error, info);
  }

  componentDidUpdate(prevProps: ChromeSurfaceErrorBoundaryProps): void {
    if (prevProps.itemId !== this.props.itemId && this.state.hasError) {
      resetFailedLazyModules();
      this.setState((prev) => ({ hasError: false, message: '', retryCount: prev.retryCount + 1 }));
    }
  }

  private handleRetry = (): void => {
    resetFailedLazyModules();
    this.setState((prev) => ({ hasError: false, message: '', retryCount: prev.retryCount + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          data-testid={`chrome-error-${this.props.surface}-${this.props.itemId}`}
          className="m-2 flex items-center justify-between gap-2 rounded-md border border-danger/40 bg-danger/10 p-3 sidra-text-xs text-danger"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold">
                Surface isolated ({this.props.surface}: {this.props.itemId})
              </p>
              <p className="truncate opacity-85">{this.state.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={this.handleRetry}
            className="inline-flex shrink-0 items-center gap-1 rounded border border-danger/40 bg-background/80 px-2 py-1 text-foreground hover:bg-background transition-colors"
          >
            <RotateCw className="h-3 w-3" />
            <span>Coba Lagi</span>
          </button>
        </div>
      );
    }
    return <Fragment key={this.state.retryCount}>{this.props.children}</Fragment>;
  }
}

function ChromeSurfaceInvoke({ render }: { render: () => ReactNode }) {
  return <>{render()}</>;
}

export function ChromeSurfaceSlot({
  surface,
  itemId,
  render,
}: {
  surface: string;
  itemId: string;
  render: () => ReactNode;
}) {
  return (
    <ChromeSurfaceErrorBoundary surface={surface} itemId={itemId}>
      <ChromeSurfaceInvoke render={render} />
    </ChromeSurfaceErrorBoundary>
  );
}
