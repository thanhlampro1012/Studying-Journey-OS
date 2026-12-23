/** Màn hình chào: quyển vở mới trên bàn. Viết tên lên nhãn rồi mở ra học. */
import { useState, type FormEvent } from 'react'
import { useSessionStore } from '@/app/session/sessionStore'
import { useAuth } from '@/app/session/AuthProvider'
import { button } from '@/components/paper'
import { isCloudConfigured } from '@/lib/env'

export function WelcomeScreen() {
  const setMode = useSessionStore((s) => s.setMode)
  const openPersonal = useSessionStore((s) => s.openPersonal)
  const { signInWithGoogle } = useAuth()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const startCloud = async () => {
    setError(null)
    try {
      setMode('cloud')
      await signInWithGoogle() // chuyển hướng sang Google, quay về sẽ ở sổ đồng bộ
    } catch (e) {
      setMode(null)
      setError(e instanceof Error ? e.message : 'Đăng nhập thất bại')
    }
  }
  const open = (event: FormEvent) => {
    event.preventDefault()
    openPersonal(name)
  }

  return (
    <main className="paper min-h-dvh overflow-x-hidden text-foreground">
      <form onSubmit={open} className="mx-auto grid min-h-dvh max-w-6xl items-center gap-x-16 gap-y-10 px-5 py-10 lg:grid-cols-[minmax(0,27rem)_1fr] lg:px-10">
        <FrontCover name={name} onName={setName} />

        <div className="max-w-lg">
          <h1 className="hand text-[2rem] leading-[1.65] text-primary sm:text-[2.75rem]">Mở vở ra, học thôi</h1>
          <p className="mt-3 text-pretty text-lg">
            Môn học, thời khoá biểu, việc phải nộp, đề tự soạn và những câu từng làm sai, tất cả nằm trong một cuốn. Mất mạng vẫn mở được.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button type="submit" className={`${button.main} min-h-12 px-6 text-base`}>Mở vở mới</button>
            <button type="button" onClick={() => setMode('guest')} className={`${button.plain} min-h-12 px-5 text-base`}>Xem sổ mẫu</button>
            {isCloudConfigured && (
              <button type="button" onClick={() => void startCloud()} className={`${button.quiet} min-h-12 text-base`}>Đăng nhập Google để đồng bộ</button>
            )}
          </div>
          {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
          <p className="mt-6 max-w-md text-sm text-muted-foreground">
            Vở mới còn trắng và chỉ lưu trong trình duyệt này. Sổ mẫu là của một bạn năm hai đang ôn thi cuối kỳ, bạn viết thử gì cũng được.
          </p>
        </div>
      </form>
    </main>
  )
}

/** Bìa vở có nhãn. Tên gõ vào hiện luôn bằng chữ viết tay. */
function FrontCover({ name, onName }: { name: string; onName: (value: string) => void }) {
  return (
    <div className="relative mx-auto w-full max-w-[22rem] lg:max-w-none">
      <TestPaper />
      <div className="relative aspect-[4/5] w-full rounded-r-lg rounded-l-sm bg-[#3b2f8b] p-6 pl-12 shadow-[0_2px_0_#2a2168,0_24px_50px_-18px_rgb(35_32_72/0.65)] sm:p-8 sm:pl-14">
        {/* Gáy vở và mép giấy */}
        <span className="absolute inset-y-0 left-0 w-7 rounded-l-sm bg-[#2a2168]" aria-hidden />
        <span className="absolute inset-y-2 -right-1.5 w-1.5 rounded-r-sm bg-[repeating-linear-gradient(to_right,#fff_0_1px,#cfd5ea_1px_2px)]" aria-hidden />
        <CoverDrawing />
        <div className="absolute inset-x-6 bottom-8 left-12 bg-white p-1.5 text-[#232048] shadow-sheet sm:left-14 sm:right-8">
          <div className="border-2 border-double border-[#43349c] px-4 pb-4 pt-3">
            <p className="text-center text-sm font-bold">NHÃN VỞ</p>
            <Row label="Vở"><span className="hand leading-9 text-[#43349c]">Tự học</span></Row>
            <Row label="Họ tên" htmlFor="welcome-name">
              <input
                id="welcome-name"
                value={name}
                maxLength={40}
                autoComplete="nickname"
                placeholder="viết tên bạn vào đây"
                onChange={(e) => onName(e.target.value)}
                className="hand w-full min-w-0 bg-transparent leading-9 text-[#43349c] outline-none placeholder:text-[#8482ab]"
              />
            </Row>
          </div>
        </div>
      </div>
    </div>
  )
}

function Row({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mt-1 flex items-baseline gap-2 border-b border-dotted border-[#8482ab] focus-within:border-solid focus-within:border-[#43349c]">
      <span className="shrink-0 text-sm">{label}:</span>
      {children}
    </label>
  )
}

/** Hình in trên bìa: ê ke, compa và mấy vòng tròn vẽ dở. */
function CoverDrawing() {
  return (
    <svg viewBox="0 0 260 170" className="mx-auto mt-1 block w-[92%]" fill="none" stroke="#cbc5f2" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <path d="M18 150V30l112 120Z M38 130V80l47 50Z" />
      <path d="M18 44h7M18 58h11M18 72h7M18 86h11M18 100h7M18 114h11M18 128h7" />
      <circle cx="186" cy="104" r="46" strokeDasharray="3 6" />
      <circle cx="186" cy="104" r="2.4" fill="#cbc5f2" />
      <g stroke="#ffe77a">
        <path d="M206 14v14M202 28h8v9h-8Z" />
        <path d="M203 37 186 104M209 37l22 58" />
        <path d="m231 95 2 9-6-7Z" fill="#ffe77a" />
        <path d="M196 66q12 6 21-3" />
      </g>
    </svg>
  )
}

/** Tờ bài kiểm tra ló ra sau quyển vở. */
function TestPaper() {
  return (
    <div className="ruled absolute -right-3 -top-6 h-64 w-60 rotate-6 border border-border bg-card px-4 pt-2 shadow-sheet sm:-right-14" aria-hidden>
      <span className="hand absolute right-4 top-1 grid size-16 -rotate-6 place-items-center rounded-full border-2 border-destructive text-xl text-destructive">8,5</span>
      <p className="text-xs leading-9 text-muted-foreground">Bài kiểm tra</p>
    </div>
  )
}
