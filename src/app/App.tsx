import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Link, Route, Routes } from 'react-router'
import { FocusStudioPage } from '@/features/focus-studio/FocusStudioPage'
import { FocusTicker } from '@/features/focus-studio/FocusTicker'
import { openFocusWorkspace } from '@/features/focus-studio/focusStore'
import { FocusRealtimeBridge } from '@/features/focus-studio/realtime/FocusRealtimeBridge'
import { SubjectsPage } from '@/features/subjects/SubjectsPage'
import { AppShell } from './AppShell'
import { RepositoryProvider } from './RepositoryProvider'
import { AuthProvider, useAuth } from './session/AuthProvider'
import { useSessionStore } from './session/sessionStore'

// Lazy route: pdf.js + KaTeX + shiki chỉ tải khi mở Reader -> trang chính nhẹ
// Màn hình chào chỉ hiện lần đầu (app nhớ chế độ) -> không nằm trong chunk chính
const LazyWelcome = lazy(() => import('@/features/demo-tour/WelcomeScreen').then((m) => ({ default: m.WelcomeScreen })))
function WelcomeScreen() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <LazyWelcome />
    </Suspense>
  )
}
const ReaderPage = lazy(() => import('@/features/reader/ReaderPage'))
const ReviewPage = lazy(() => import('@/features/review/ReviewPage'))
const MistakesPage = lazy(() => import('@/features/mistakes/MistakesPage'))
const AlgoPage = lazy(() => import('@/features/algo/AlgoPage'))
const AnalyticsPage = lazy(() => import('@/features/analytics/AnalyticsPage'))
const GraphPage = lazy(() => import('@/features/graph/GraphPage'))
const ReportPage = lazy(() => import('@/features/report/ReportPage'))
const ExamListPage = lazy(() => import('@/features/exam/ExamListPage'))
const ExamRunPage = lazy(() => import('@/features/exam/ExamRunPage'))
const ExamResultPage = lazy(() => import('@/features/exam/ExamResultPage'))
const DriveCallbackPage = lazy(() => import('@/features/drive/DriveCallbackPage'))
const EnglishPage = lazy(() => import('@/features/english/EnglishPage'))
const TimetablePage = lazy(() => import('@/features/timetable/TimetablePage'))

function WorkspaceQueries({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: {
      mutations: { networkMode: 'always' },
      queries: { networkMode: 'offlineFirst', staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
    },
  }))
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
        {/* Giữ nhịp đồng hồ ở gốc app khi chuyển trang trong cùng không gian. */}
        <FocusTicker />
        <ModeGate />
      </BrowserRouter>
    </AuthProvider>
  )
}

/** Quyết định hiển thị màn hình chào hay ứng dụng, dựa trên chế độ + trạng thái đăng nhập. */
function ModeGate() {
  const mode = useSessionStore((s) => s.mode)
  const { status, userId } = useAuth()
  const workspace = mode === 'cloud' ? (userId ? `cloud:${userId}` : null) : mode
  const [ready, setReady] = useState<string | null>(null)
  useEffect(() => {
    openFocusWorkspace(workspace ?? 'welcome')
    setReady(workspace)
  }, [workspace])

  if (mode === null) return <WelcomeScreen />
  if (mode === 'cloud') {
    if (status === 'loading') return <Splash />
    if (status !== 'signed-in' || !userId) return <WelcomeScreen />
  }
  // Chỉ gắn Realtime và Micro-Log khi đã khôi phục đúng phiên của người dùng hiện tại.
  if (ready !== workspace) return <Splash text="Đang mở không gian học…" />

  return (
    <WorkspaceQueries key={workspace}>
      {/* Cloud Mode tải chunk Supabase repository + Sync Engine lần đầu */}
      <Suspense fallback={<Splash text="Đang mở không gian Cloud…" />}>
      <RepositoryProvider mode={mode} userId={userId}>
        {mode === 'cloud' && userId && <FocusRealtimeBridge userId={userId} />}
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<SubjectsPage />} />
            <Route path="focus" element={<FocusStudioPage />} />
            <Route
              path="reader"
              element={
                <Suspense fallback={<p className="p-6 text-sm text-muted-foreground">Đang tải trình đọc…</p>}>
                  <ReaderPage />
                </Suspense>
              }
            />
            <Route
              path="review"
              element={
                <Suspense fallback={<p className="text-sm text-muted-foreground">Đang tải…</p>}>
                  <ReviewPage />
                </Suspense>
              }
            />
            <Route
              path="mistakes"
              element={
                <Suspense fallback={<p className="text-sm text-muted-foreground">Đang tải…</p>}>
                  <MistakesPage />
                </Suspense>
              }
            />
            <Route path="algo" element={<Lazy><AlgoPage /></Lazy>} />
            <Route path="timetable" element={<Lazy><TimetablePage /></Lazy>} />
            <Route path="analytics" element={<Lazy><AnalyticsPage /></Lazy>} />
            <Route path="graph" element={<Lazy><GraphPage /></Lazy>} />
            <Route path="report" element={<Lazy><ReportPage /></Lazy>} />
            <Route path="english" element={<Lazy><EnglishPage /></Lazy>} />
            <Route path="exam" element={<Lazy><ExamListPage /></Lazy>} />
            <Route path="exam/:bankId" element={<Lazy><ExamRunPage /></Lazy>} />
            <Route path="exam/attempts/:attemptId" element={<Lazy><ExamResultPage /></Lazy>} />
            <Route path="drive-callback" element={<Lazy><DriveCallbackPage /></Lazy>} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </RepositoryProvider>
      </Suspense>
    </WorkspaceQueries>
  )
}

/** Bọc route lazy-load với màn hình chờ chung. */
function Lazy({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<p className="text-sm text-muted-foreground">Đang tải…</p>}>{children}</Suspense>
}

function Splash({ text = 'Đang kiểm tra phiên đăng nhập…' }: { text?: string }) {
  return (
    <div role="status" className="grid min-h-dvh place-items-center bg-background text-muted-foreground">
      {text}
    </div>
  )
}

function NotFound() {
  return (
    <div className="text-center text-muted-foreground">
      <p>Trang này chưa tồn tại.</p>
      <Link to="/" className="text-primary underline">
        Về trang Môn học
      </Link>
    </div>
  )
}
