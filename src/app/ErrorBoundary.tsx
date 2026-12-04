/**
 * Error Boundary: một component lỗi khi render không còn làm trắng cả ứng dụng.
 *
 * - `scope="page"`: bọc nội dung trang trong AppShell. Trang lỗi chỉ thay vùng giữa bằng thông báo,
 *   sidebar + Focus Dock vẫn chạy (nhạc, đồng hồ không ngắt). Chuyển trang là tự hồi phục (AppShell đặt key theo đường dẫn).
 * - `scope="root"`: lưới an toàn cuối cùng ở main.tsx.
 * React chỉ hỗ trợ Error Boundary bằng class component (chưa có hook tương đương).
 */
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { reportError } from '@/lib/monitoring/monitoring'

interface Props {
  scope: 'page' | 'root'
  children: ReactNode
}

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null }

  static getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error)
    reportError(error, { scope: this.props.scope, componentStack: (info.componentStack ?? '').slice(0, 2000) })
  }

  private retry = () => this.setState({ error: null })

  override render() {
    const { error } = this.state
    if (!error) return this.props.children
    return this.props.scope === 'page' ? (
      <PageFallback message={error.message} onRetry={this.retry} />
    ) : (
      <div className="grid min-h-dvh place-items-center bg-background p-6 text-foreground">
        <PageFallback message={error.message} onRetry={() => window.location.reload()} retryLabel="Tải lại ứng dụng" />
      </div>
    )
  }
}

function PageFallback({ message, onRetry, retryLabel = 'Thử lại' }: { message: string; onRetry: () => void; retryLabel?: string }) {
  return (
    <div role="alert" className="mx-auto max-w-md rounded-lg border border-destructive/40 bg-card p-5">
      <h2 className="font-semibold text-destructive">Trang này gặp lỗi</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Dữ liệu của bạn vẫn an toàn trong máy. Bạn có thể thử lại, hoặc chuyển sang trang khác ở thanh bên.
      </p>
      <pre className="mt-3 max-h-28 overflow-auto rounded bg-secondary px-2 py-1.5 font-mono text-xs text-muted-foreground">{message}</pre>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition-transform hover:opacity-90 active:scale-[0.97]"
      >
        {retryLabel}
      </button>
    </div>
  )
}
