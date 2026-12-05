import { Component, type ErrorInfo, type ReactNode } from 'react'
import { LogoMark } from './Logo'

interface Props {
  children: ReactNode
  /** Change this value to force the boundary to reset (e.g. route change). */
  resetKey?: string
}

interface State {
  error: Error | null
}

/** Catches render errors anywhere below it and shows a readable error screen
 *  instead of a blank page. Without this, any thrown render error unmounts the
 *  entire React tree and the user sees nothing. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep the real error visible in the console for debugging.
    console.error('Render error caught by ErrorBoundary:', error, info)
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null })
    }
  }

  reset = () => this.setState({ error: null })

  render() {
    if (this.state.error) {
      return (
        <div className="relative min-h-screen overflow-hidden bg-maroon-950 text-white">
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: 'radial-gradient(60% 50% at 20% 0%, rgba(143,29,38,0.55), rgba(35,5,7,0) 70%)' }}
          />
          <div className="relative mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 py-20 text-center">
            <LogoMark size={56} tone="light" />
            <h1 className="mt-6 font-display text-2xl font-bold">This page hit a problem</h1>
            <p className="mt-3 text-sm text-white/70">
              An unexpected error occurred while loading this page. You can try again, or head back to the dashboard.
            </p>
            {import.meta.env.DEV && this.state.error && (
              <pre className="mt-5 w-full max-w-md overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 text-left text-xs text-amber-200">
                {this.state.error.stack || this.state.error.message}
              </pre>
            )}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.reset}
                className="rounded-lg bg-gold-500 px-5 py-2.5 text-sm font-semibold text-maroon-950 transition hover:bg-gold-400"
              >
                Try again
              </button>
              <a
                href="/"
                className="rounded-lg border border-white/20 px-5 py-2.5 text-sm font-semibold text-white/90 transition hover:bg-white/10"
              >
                Back to home
              </a>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
