import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Game runtime error:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="flex h-full w-full items-center justify-center bg-[#06080c] p-6 text-[#ede6d8]">
          <div className="max-w-md border border-[#d8bc84]/25 bg-[#0b0f17] p-8 text-center">
            <h1 className="font-display text-xl tracking-wide text-[#d8bc84]">
              Scene Initialization Interrupted
            </h1>
            <p className="mt-3 text-sm text-[#a29b8e]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 border border-[#d8bc84]/45 bg-[#1a1510] px-5 py-2.5 text-sm font-medium text-[#ede6d8] transition-colors hover:bg-[#2a2016]"
            >
              Reload Project
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
