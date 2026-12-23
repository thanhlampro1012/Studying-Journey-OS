/**
 * Error Boundary: một component lỗi khi render không còn làm trắng cả ứng dụng.
 *
 * - `scope="page"`: bọc nội dung trang trong AppShell. Trang lỗi chỉ thay vùng giữa bằng thông báo,
 *   thanh bên và cây thước vẫn chạy (nhạc, đồng hồ không ngắt). Chuyển trang là tự hồi phục (AppShell đặt key theo đường dẫn).
 * - `scope="root"`: lưới an toàn cuối cùng ở main.tsx.
 * React chỉ hỗ trợ Error Boundary bằng class component (chưa có hook tương đương).
 */
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { BlankPage, button } from '@/components/paper'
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
          title="StudyOS vừa có bản mới"
          hint="Tải lại trang là dùng được bản mới. Bài vở của bạn vẫn còn nguyên."
          onRetry={() => window.location.reload()}
          retryLabel="Tải lại trang"
        />
      )
      return this.props.scope === 'page' ? update : <div className="grid min-h-dvh place-items-center bg-background p-6 text-foreground">{update}</div>
    }
    return this.props.scope === 'page' ? (
      <PageFallback message={error.message} onRetry={this.retry} />
    ) : (
      <div className="grid min-h-dvh place-items-center bg-background p-6 text-foreground">
        <PageFallback message={error.message} onRetry={() => window.location.reload()} retryLabel="Tải lại trang" />
      </div>
    )
  }
}

interface FallbackProps {
  onRetry: () => void
  retryLabel?: string
  /** Có `message` = lỗi thật (kèm chi tiết kỹ thuật); không có = thông báo bình thường như bản cập nhật. */
  message?: string
  title?: string
  hint?: string
}

function PageFallback({
  message,
  onRetry,
  retryLabel = 'Thử lại',
  title = 'Trang này bị trục trặc',
  hint = 'Bài vở của bạn vẫn còn nguyên. Thử lại xem sao, hoặc sang trang khác ở thanh bên.',
}: FallbackProps) {
  const isError = message !== undefined
  return (
    <div role={isError ? 'alert' : 'status'} className="mx-auto max-w-lg">
      <BlankPage title={title} action={<button type="button" onClick={onRetry} className={button.main}>{retryLabel}</button>}>
        <p>{hint}</p>
        {isError && (
          <details>
            <summary className="cursor-pointer">Chi tiết lỗi</summary>
            <pre className="max-h-28 overflow-auto bg-secondary px-3 py-2 font-mono text-xs leading-normal">{message}</pre>
          </details>
        )}
      </BlankPage>
    </div>
  )
}
