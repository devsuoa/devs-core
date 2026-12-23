import { Component, Fragment, type ErrorInfo, type ReactNode } from "react";
import { clearWrappedMarker, reportWrappedError } from "../../lib/wrappedCrashMonitor";

type Props = {
  children: ReactNode;
  onClose: () => void;
};

type State = { failed: boolean; attempt: number };

/**
 * Catches render errors in the slideshow, so a slide that fails on one device
 * shows a way out (and gets reported) instead of a blank page.
 */
export default class WrappedErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, attempt: 0 };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportWrappedError(error, "render");
    console.error("Wrapped crashed:", error, info.componentStack);
    // Reported here, so the next page load shouldn't count it as a crash too.
    clearWrappedMarker();
  }

  private retry = () => {
    this.setState((s) => ({ failed: false, attempt: s.attempt + 1 }));
  };

  render() {
    if (!this.state.failed) {
      // A new key remounts the slideshow from the start on retry.
      return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
    }
    return (
      <div className="fixed inset-0 z-[1000] flex flex-col items-center justify-center gap-4 bg-black px-6 text-center text-white">
        <p className="text-lg">Something went wrong while playing your Wrapped.</p>
        <div className="flex gap-3">
          <button type="button" onClick={this.retry} className="border border-white px-4 py-2">
            Try again
          </button>
          <button type="button" onClick={this.props.onClose} className="px-4 py-2 underline">
            Close
          </button>
        </div>
      </div>
    );
  }
}
