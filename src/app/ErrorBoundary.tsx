/**
 * Error Boundary: một component lỗi khi render không còn làm trắng cả ứng dụng.
 *
 * - `scope="page"`: bọc nội dung trang trong AppShell. Trang lỗi chỉ thay vùng giữa bằng thông báo,
 *   sidebar + Focus Dock vẫn chạy (nhạc, đồng hồ không ngắt). Chuyển trang là tự hồi phục (AppShell đặt key theo đường dẫn).
 * - `scope="root"`: lưới an toàn cuối cùng ở main.tsx.
 * React chỉ hỗ trợ Error Boundary bằng class component (chưa có hook tương đương).
 */
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { isChunkLoadError, reloadForNewVersion } from '@/lib/chunkReload'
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
    // Lệch phiên bản sau deploy: không phải bug -> tự tải lại một lần, không gửi báo lỗi
    if (isChunkLoadError(error)) {
      reloadForNewVersion()
      return
    }
    console.error(error)
    reportError(error, { scope: this.props.scope, componentStack: (info.componentStack ?? '').slice(0, 2000) })
  }

  private retry = () => this.setState({ error: null })

  override render() {
    const { error } = this.state
    if (!error) return this.props.children
    if (isChunkLoadError(error)) {
      const update = (
        <PageFallback
          title="Có bản cập nhật mới"
          hint="StudyOS vừa được cập nhật nên trang này cần tải lại để dùng phiên bản mới. Dữ liệu của bạn vẫn an toàn."
          onRetry={() => window.location.reload()}
          retryLabel="Tải lại ứng dụng"
        />
      )
      return this.props.scope === 'page' ? update : <div className="grid min-h-dvh place-items-center bg-background p-6 text-foreground">{update}</div>
    }
    return this.props.scope === 'page' ? (
      <PageFallback message={error.message} onRetry={this.retry} />
    ) : (
      <div className="grid min-h-dvh place-items-center bg-background p-6 text-foreground">
        <PageFallback message={error.message} onRetry={() => window.location.reload()} retryLabel="Tải lại ứng dụng" />
      </div>
    )
  }
}

interface FallbackProps {
  onRetry: () => void
  retryLabel?: string
  /** Có `message` = lỗi thật (khung đỏ + chi tiết kỹ thuật); không có = thông báo bình thường như bản cập nhật. */
  message?: string
  title?: string
  hint?: string
}

function PageFallback({
  message,
  onRetry,
  retryLabel = 'Thử lại',
  title = 'Trang này gặp lỗi',
  hint = 'Dữ liệu của bạn vẫn an toàn trong máy. Bạn có thể thử lại, hoặc chuyển sang trang khác ở thanh bên.',
}: FallbackProps) {
  const isError = message !== undefined
  return (
    <div role={isError ? 'alert' : 'status'} className={`mx-auto max-w-md rounded-lg border bg-card p-5 ${isError ? 'border-destructive/40' : 'border-border'}`}>
      <h2 className={`font-semibold ${isError ? 'text-destructive' : 'text-foreground'}`}>{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
      {isError && <pre className="mt-3 max-h-28 overflow-auto rounded bg-secondary px-2 py-1.5 font-mono text-xs text-muted-foreground">{message}</pre>}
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
