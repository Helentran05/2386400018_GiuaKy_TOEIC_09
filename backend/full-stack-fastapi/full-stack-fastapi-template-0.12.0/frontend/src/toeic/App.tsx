import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'

const paths: Record<string, ReactNode> = {
  home: <><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></>,
  book: <><path d="M12 7v14M3 18V5a2 2 0 0 1 2-2h2a5 5 0 0 1 5 5 5 5 0 0 1 5-5h2a2 2 0 0 1 2 2v13h-4a5 5 0 0 0-5 3 5 5 0 0 0-5-3Z"/></>,
  file: <><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v6h6M8 13h8m-8 4h8"/></>,
  upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 8l5-5 5 5m-5-5v12"/></>,
  stats: <><path d="M3 3v18h18M8 16v-3m5 3V8m5 8V5"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  verified: <><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-3-12a4 4 0 0 1 0 8"/><circle cx="9" cy="7" r="4"/></>,
  target: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
  right: <path d="m9 18 6-6-6-6"/>, left: <path d="m15 18-6-6 6-6"/>, down: <path d="m6 9 6 6 6-6"/>, arrow: <path d="M4 12h16m-7-7 7 7-7 7"/>,
  plus: <path d="M12 5v14M5 12h14"/>, close: <path d="m6 6 12 12M18 6 6 18"/>, menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4m-5 3h18"/></>,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></>,
  more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  pencil: <><path d="m14 6 4 4M4 20l4-.8L20 7a2.8 2.8 0 0 0-4-4L4 15Z"/></>,
  send: <><path d="m22 2-7 20-4-9-9-4Z"/><path d="m22 2-11 11"/></>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  cloud: <><path d="M20 16a4.5 4.5 0 0 0-1-8.8h-1.4A7 7 0 1 0 5 16m7 5V11m-4 4 4-4 4 4"/></>,
}
function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{paths[name]}</svg>
}

const panel = 'rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_#0f172a05]'
const field = 'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800'
const muted = 'text-slate-600'
const letters = ['A', 'B', 'C', 'D']
const counts = [30, 16, 54]
const starts = [101, 131, 147]
const partOf = (n: number) => n < 131 ? 0 : n < 147 ? 1 : 2
const range = (length: number, start = 0) => Array.from({ length }, (_, i) => start + i)
const fmt = (n: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(n)
const dateAt = (back = 0) => { const d = new Date(); d.setDate(d.getDate() - back); return d }
const date = (d: Date) => new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d)
const shortDate = (d: Date) => new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(d)

type Question = { id: number; n: number; text: string; options: string[]; answer: number; hint: string; shuffle: boolean; independent: boolean; group: number }
type Group = { id: number; part: number; docs: string[]; code: string; instruction: string; shuffle: boolean; passageIds: number[] }
type Exam = { id: number; title: string; time: number; created: Date; published: boolean; questions: Question[]; groups: Group[]; directions: string[]; questionCount?: number }
type Page = 'dashboard' | 'exams' | 'import' | 'results' | 'preview' | 'edit'
type EditTarget = 'all' | 'info' | 'question' | { document: number }
type Attempt = { id: string; exam: number; name: string; start: Date; end: Date | null; right: number; wrong: number; skipped: number; errors: number[]; status: string }
type Validation = { title: string; minutes: number; parts: number[]; questions: number; groups: number; passages: number; answers: number }
const apiBase = (import.meta.env.VITE_TOEIC_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiBase + '/api/v1' + path, init)
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'API trả lỗi HTTP ' + response.status)
  return data as T
}
const errorText = (e: unknown) => e instanceof Error ? e.message : String(e)
const normalize = (e: Omit<Exam, 'created'> & { created: string | Date }): Exam => ({ ...e, created: new Date(e.created), questions: e.questions ?? [], groups: e.groups ?? [], directions: e.directions ?? [] })
const loadDetail = async (id: number) => normalize(await api<Exam>('/figma/exams/' + id))
const fileBody = (file: File) => { const form = new FormData(); form.append('file', file); return form }
const completed = (rows: Attempt[]) => rows.filter(r => r.end)
const avg = (rows: Attempt[], key: 'right' | 'wrong' | 'skipped') => rows.length ? rows.reduce((sum, row) => sum + row[key], 0) / rows.length : 0

function Btn({ children, onClick, icon, kind = 'secondary', disabled, type = 'button' }: { children: ReactNode; onClick?: () => void; icon?: string; kind?: 'primary' | 'secondary' | 'light' | 'ghost'; disabled?: boolean; type?: 'button' | 'submit' }) {
  const style = { primary: 'bg-blue-600 text-white hover:bg-blue-700', secondary: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50', light: 'bg-white text-blue-700 hover:bg-blue-50', ghost: 'text-blue-700 hover:bg-blue-50' }
  return <button type={type} onClick={onClick} disabled={disabled} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${style[kind]}`}>{icon && <Icon name={icon} size={17}/>} {children}</button>
}
function IconButton({ icon, label, onClick, expanded }: { icon: string; label: string; onClick: () => void; expanded?: boolean }) {
  return <button type="button" aria-label={label} aria-expanded={expanded} title={label} onClick={onClick} className="inline-grid size-11 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-blue-700"><Icon name={icon} size={18}/></button>
}
function Badge({ children, tone = 'amber' }: { children: ReactNode; tone?: 'amber' | 'green' | 'blue' }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${tone === 'green' ? 'bg-emerald-50 text-emerald-800' : tone === 'blue' ? 'bg-blue-50 text-blue-800' : 'bg-amber-50 text-amber-900'}`}><span aria-hidden="true" className={`size-1.5 rounded-full ${tone === 'green' ? 'bg-emerald-500' : tone === 'blue' ? 'bg-blue-600' : 'bg-amber-500'}`}/>{children}</span>
}
const Status = ({ exam }: { exam: Exam }) => <Badge tone={exam.published ? 'green' : 'amber'}>{exam.published ? 'Đã xuất bản' : 'Bản nháp'}</Badge>
function Heading({ title, desc, children }: { title: string; desc: string; children?: ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-[28px] leading-tight font-bold tracking-[-0.035em]">{title}</h1><p className={`mt-1.5 ${muted}`}>{desc}</p></div>{children}</div>
}
function Metrics({ items }: { items: { label: string; value: number; icon: string; detail: string }[] }) {
  const colors = ['bg-blue-50 text-blue-700', 'bg-emerald-50 text-emerald-700', 'bg-violet-50 text-violet-700', 'bg-amber-50 text-amber-800']
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{items.map((item, i) => <div key={item.label} className={`${panel} p-4.5`}><div className="flex items-center gap-3"><span className={`grid size-10 shrink-0 place-items-center rounded-[10px] ${colors[i]}`}><Icon name={item.icon} size={19}/></span><p className="font-medium text-slate-700">{item.label}</p></div><p className="mt-3 text-[29px] leading-none font-bold tracking-[-0.04em] tabular-nums">{fmt(item.value)}</p><p className={`mt-2 ${muted}`}>{item.detail}</p></div>)}</div>
}
function HeroArt() {
  return <svg aria-hidden="true" viewBox="0 0 440 190" className="pointer-events-none absolute right-0 bottom-0 hidden h-full w-[min(45%,440px)] md:block">
    <defs><pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" fill="#bfdbfe" opacity=".38"/></pattern><linearGradient id="sheet" x2="1" y2="1"><stop stopColor="#eff6ff"/><stop offset="1" stopColor="#bfdbfe"/></linearGradient></defs>
    <circle cx="312" cy="105" r="164" fill="#93c5fd" opacity=".12"/><circle cx="312" cy="105" r="129" fill="none" stroke="#dbeafe" opacity=".25"/><circle cx="312" cy="105" r="106" fill="none" stroke="#dbeafe" opacity=".22"/>
    <rect x="84" y="33" width="325" height="139" fill="url(#dots)"/>
    <g transform="translate(215 27) rotate(12 55 67)"><rect x="8" y="8" width="101" height="130" rx="13" fill="#1e40af" opacity=".44"/><path d="M14 0h65l30 29v96a12 12 0 0 1-12 12H14a12 12 0 0 1-12-12V12A12 12 0 0 1 14 0Z" fill="url(#sheet)"/><path d="M79 0v20a9 9 0 0 0 9 9h21Z" fill="#93c5fd"/><rect x="20" y="24" width="38" height="6" rx="3" fill="#2563eb"/><rect x="20" y="39" width="52" height="4" rx="2" fill="#93c5fd"/>
    {[61, 82, 103].map(y => <g key={y}><rect x="20" y={y} width="12" height="12" rx="3" fill="#dbeafe" stroke="#60a5fa"/><path d={`M23 ${y+6}l2 2 4-5`} fill="none" stroke="#2563eb" strokeWidth="1.5"/><rect x="42" y={y+4} width="43" height="4" rx="2" fill="#60a5fa"/></g>)}</g>
    <g transform="translate(168 104) rotate(-12)"><rect width="45" height="45" rx="11" fill="#60a5fa" stroke="#bfdbfe"/><path d="m13 23 7 7 13-14" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></g>
    <g transform="translate(330 88) rotate(13)"><rect width="55" height="55" rx="12" fill="#dbeafe"/><path d="M14 38h27M19 32v-7m8 7V18m8 14V13" fill="none" stroke="#2563eb" strokeWidth="3" strokeLinecap="round"/></g>
    <path d="M159 47h12m-6-6v12m199-18h14m-7-7v14m30 108h10m-5-5v10" stroke="#dbeafe" strokeWidth="1.5" strokeLinecap="round"/><circle cx="124" cy="139" r="3" fill="#bfdbfe"/><circle cx="391" cy="62" r="3" fill="#bfdbfe"/>
  </svg>
}

function LineChart({ values, labels }: { values: number[]; labels: string[] }) {
  const max = Math.max(4, Math.ceil(Math.max(...values) / 4) * 4)
  const x = (i: number) => 12 + i * (576 / Math.max(1, values.length - 1))
  const y = (n: number) => 152 - n / max * 141
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ')
  return <div role="img" aria-label={values.map((v, i) => `${labels[i]}: ${v} lượt`).join('; ')} className="grid grid-cols-[34px_1fr] gap-x-2">
    <div className="flex h-[156px] flex-col justify-between py-0.5 text-right text-xs text-slate-600">{range(5).map(i => <span key={i}>{fmt(max * (4 - i) / 4)}</span>)}</div>
    <svg viewBox="0 0 600 160" preserveAspectRatio="none" className="h-[156px] w-full overflow-visible">
      <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#bfdbfe" stopOpacity=".72"/><stop offset="1" stopColor="#eff6ff" stopOpacity=".38"/></linearGradient></defs>
      {range(5).map(i => <line key={i} x1="0" x2="600" y1={y(max*i/4)} y2={y(max*i/4)} stroke="#e2e8f0" strokeDasharray={i ? '4 4' : undefined}/>)}
      <path d={`${line} L${x(values.length-1)},152 L12,152 Z`} fill="url(#area)"/><path d={line} stroke="#2563eb" strokeWidth="2.8" vectorEffect="non-scaling-stroke" fill="none" strokeLinejoin="round"/>
      {values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={values.length > 10 ? 2 : 4} fill="white" stroke="#2563eb" strokeWidth="2" vectorEffect="non-scaling-stroke"><title>{`${labels[i]}: ${v} lượt`}</title></circle>)}
    </svg>
    <div/><div className="mt-2 flex justify-between gap-1 text-xs text-slate-600">{labels.filter((_, i) => labels.length <= 7 || i % 4 === 0 || i === labels.length-1).map(label => <span key={label}>{label}</span>)}</div>
  </div>
}
function Donut({ items, center, caption }: { items: { label: string; value: number; color: string }[]; center: string; caption: string }) {
  const total = items.reduce((a, b) => a + b.value, 0)
  let start = 0
  const segments = items.map(item => { const from = start; start += total ? item.value / total * 100 : 0; return `${item.color} ${from}% ${start}%` })
  return <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-4 @[360px]:flex-nowrap">
    <div role="img" aria-label={items.map(i => `${i.label}: ${fmt(i.value)}`).join('; ')} className="grid size-[142px] shrink-0 place-items-center rounded-full" style={{ background: total ? `conic-gradient(${segments.join(',')})` : '#e2e8f0' }}><div className="grid size-[108px] content-center justify-items-center rounded-full bg-white"><strong className="text-[25px] leading-tight tracking-tight">{center}</strong><span className="text-sm text-slate-600">{caption}</span></div></div>
    <ul className="min-w-36 flex-1 space-y-2.5">{items.map(i => <li key={i.label} className="flex items-center gap-2 text-sm text-slate-700"><span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: i.color }}/><span className="flex-1">{i.label}</span><strong className="text-slate-900">{total ? fmt(i.value / total * 100) : '0'}%</strong></li>)}</ul>
  </div>
}
const buckets = [{ label: '80–100 câu', color: '#2563eb', min: 80, max: 100 }, { label: '60–79 câu', color: '#60a5fa', min: 60, max: 79 }, { label: '40–59 câu', color: '#10b981', min: 40, max: 59 }, { label: 'Dưới 40 câu', color: '#f59e0b', min: 0, max: 39 }]
const distribution = (rows: Attempt[]) => buckets.map(b => ({ ...b, value: rows.filter(r => r.right >= b.min && r.right <= b.max).length }))
function ChartTitle({ title, desc, children }: { title: string; desc: string; children?: ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-base font-bold tracking-tight">{title}</h2><p className={`mt-1 ${muted}`}>{desc}</p></div>{children}</div>
}
function Empty({ text }: { text: string }) {
  return <div className="grid justify-items-center gap-3 p-9 text-center text-slate-600"><span className="grid size-12 place-items-center rounded-xl bg-slate-100"><Icon name="file"/></span><p>{text}</p></div>
}

const nav: { page: Page; label: string; icon: string }[] = [{ page: 'dashboard', label: 'Tổng quan', icon: 'home' }, { page: 'exams', label: 'Quản lý đề thi', icon: 'file' }, { page: 'import', label: 'Import đề thi', icon: 'upload' }, { page: 'results', label: 'Thống kê kết quả', icon: 'stats' }]
const pageNames: Record<Page, string> = { dashboard: 'Tổng quan', exams: 'Quản lý đề thi', import: 'Import đề thi', results: 'Thống kê kết quả', preview: 'Xem trước đề thi', edit: 'Chỉnh sửa đề thi' }

export default function App() {
  const [exams, setExams] = useState<Exam[]>([])
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState<Exam | null>(null)
  const [page, setPage] = useState<Page>('dashboard')
  const [current, setCurrent] = useState(0)
  const [resultsId, setResultsId] = useState(0)
  const [publishId, setPublishId] = useState<number | null>(null)
  const [toast, setToast] = useState('')
  const [mobile, setMobile] = useState(false)
  const [question, setQuestion] = useState(101)
  const [editTarget, setEditTarget] = useState<EditTarget>('all')
  const exam = detail?.id === current ? detail : null
  const publishing = detail?.id === publishId ? detail : null
  const refresh = async () => {
    const list = await api<Exam[]>('/figma/exams')
    setExams(list.map(normalize))
    setResultsId(id => list.some(e => e.id === id) ? id : list[0]?.id ?? 0)
    const rows = await api<Attempt[]>('/figma/attempts')
    setAttempts(rows.map(a => ({ ...a, start: new Date(a.start), end: a.end ? new Date(a.end) : null })))
  }
  useEffect(() => { setBusy(true); refresh().catch(e => setError(errorText(e))).finally(() => setBusy(false)) }, [])
  const run = async (fn: () => Promise<void>) => {
    if (busy) return
    setBusy(true); setError('')
    try { await fn() } catch (e) { setError(errorText(e)) } finally { setBusy(false) }
  }
  const go = (next: Page) => { setPage(next); setMobile(false); setError(''); window.scrollTo(0, 0); if (next === 'dashboard' || next === 'results' || next === 'exams') void run(refresh) }
  const open = (next: 'preview' | 'edit', e: Exam) => void run(async () => {
    const data = await loadDetail(e.id)
    if (!data.questions.length) throw new Error('Đề thi chưa có câu hỏi.')
    setDetail(data); setCurrent(e.id); setQuestion(data.questions[0].n); setEditTarget('all')
    go(next === 'edit' && data.published ? 'preview' : next)
  })
  const editFromPreview = (target: EditTarget, n = question) => { if (exam?.published) { setError('Đề đã xuất bản, không thể chỉnh sửa.'); return }; setEditTarget(target); setQuestion(n); go('edit') }
  const stats = (e: Exam) => { setResultsId(e.id); go('results') }
  const tableActions = { preview: (e: Exam) => open('preview', e), edit: (e: Exam) => open('edit', e), publish: (e: Exam) => void run(async () => { const data = await loadDetail(e.id); setDetail(data); setCurrent(e.id); setPublishId(e.id) }), stats }
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(''), 4200); return () => window.clearTimeout(timer) }, [toast])
  const sideActive = page === 'preview' || page === 'edit' ? 'exams' : page

  return <div className="toeic-figma min-h-screen bg-slate-50 text-sm text-slate-900">
    {mobile && <button aria-label="Đóng điều hướng" className="fixed inset-0 z-30 bg-slate-950/45 lg:hidden" onClick={() => setMobile(false)}/>}
    <aside aria-label="Thanh điều hướng" className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-[#0F172A] text-white ${mobile ? 'flex' : 'hidden lg:flex'}`}>
      <button onClick={() => go('dashboard')} className="flex min-h-[73px] items-center gap-3 border-b border-slate-700/70 px-5 text-left"><span className="grid size-10 shrink-0 place-items-center rounded-[11px] bg-blue-600"><Icon name="book" size={22}/></span><span><strong className="block text-[15px] leading-5 font-bold">TOEIC Exam Manager</strong><span className="text-sm font-medium text-slate-300">Cổng giảng viên</span></span></button>
      <nav className="space-y-1.5 px-3.5 pt-7"><p className="mb-3 px-3 text-sm font-semibold text-slate-400">Không gian quản trị</p>{nav.map(n => <button key={n.page} onClick={() => go(n.page)} aria-current={sideActive === n.page ? 'page' : undefined} className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left font-medium ${sideActive === n.page ? 'bg-blue-600 font-semibold text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`}><Icon name={n.icon} size={19}/>{n.label}</button>)}</nav>
      <div className="mt-auto border-t border-slate-700/70 p-4"><div className="flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-800/70 p-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-500/20 text-blue-200"><Icon name="book" size={18}/></span><div><p className="font-semibold">TOEIC Reading</p><p className="mt-0.5 text-sm text-slate-300">Dữ liệu SQL Server</p></div></div></div>
    </aside>
    <div className="min-w-0 lg:ml-60">
      <header className="flex min-h-[73px] items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3"><div className="lg:hidden"><IconButton icon="menu" label="Mở điều hướng" onClick={() => setMobile(true)} expanded={mobile}/></div><button className="hidden min-h-11 items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-700 sm:flex" onClick={() => go('dashboard')}><Icon name="home" size={16}/> Quản trị</button><span className="hidden text-slate-500 sm:block"><Icon name="right" size={14}/></span><span className="font-semibold">{pageNames[page]}</span></div>
        <div className="flex shrink-0 items-center gap-2.5"><span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-blue-100 text-sm font-bold text-blue-800">GV</span><div className="hidden sm:block"><p className="font-semibold">Giảng viên TOEIC</p><p className={`mt-0.5 ${muted}`}>Giảng viên</p></div></div>
      </header>
      <main className="mx-auto max-w-[1640px] p-4 sm:px-7 sm:py-6">
        {error && <div role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-red-800">{error} <button onClick={() => void run(refresh)} className="underline">Tải lại dữ liệu</button></div>}
        {busy && <p role="status" className="mb-3 text-blue-800">Đang tải dữ liệu…</p>}
        {page === 'dashboard' && <Dashboard attempts={attempts} exams={exams} go={go} actions={tableActions}/>}
        {page === 'exams' && <ExamList exams={exams} go={go} actions={tableActions}/>}
        {page === 'import' && <ImportExam done={async file => { const saved = await api<{exam_id: number; title: string; duration_minutes: number; question_count: number}>('/exams/import', { method: 'POST', body: fileBody(file) }); const result: Exam = { id: saved.exam_id, title: saved.title, time: saved.duration_minutes, questionCount: saved.question_count, created: new Date(), published: false, questions: [], groups: [], directions: [] }; setExams(prev => [result, ...prev.filter(e => e.id !== result.id)]); return result }} preview={e => open('preview', e)} list={() => go('exams')}/>}
        {page === 'preview' && exam && <Preview exam={exam} question={question} setQuestion={setQuestion} back={() => go('exams')} edit={editFromPreview} publish={() => setPublishId(exam.id)}/>}
        {page === 'edit' && exam && <EditExam key={exam.id} exam={exam} initial={question} target={editTarget} cancel={() => go('preview')} save={async (e, n) => { const data = normalize(await api<Exam>('/figma/exams/' + e.id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(e) })); setDetail(data); setExams(prev => prev.map(x => x.id === data.id ? data : x)); setQuestion(n); go('preview'); setToast('Đã lưu thay đổi đề thi.') }}/>}
        {page === 'results' && <Results attempts={attempts} exams={exams} id={resultsId} select={setResultsId}/>}
      </main>
    </div>
    {publishing && <Publish exam={publishing} close={() => setPublishId(null)} confirm={async () => { await api('/exams/' + publishing.id + '/publish', { method: 'POST' }); setPublishId(null); setDetail(null); go('exams'); setToast('Đã xuất bản đề thi thành công.') }}/>}
    {toast && <div role="status" className="fixed right-4 bottom-4 z-50 flex max-w-[calc(100%-2rem)] items-center gap-3 rounded-xl border border-emerald-200 bg-white py-1 pl-4 pr-1 font-semibold text-emerald-900 shadow-lg"><Icon name="verified"/>{toast}<IconButton icon="close" label="Đóng thông báo" onClick={() => setToast('')}/></div>}
  </div>
}

type Actions = Record<'preview' | 'edit' | 'publish' | 'stats', (e: Exam) => void>
function Dashboard({ exams, go, actions, attempts }: { attempts: Attempt[]; exams: Exam[]; go: (p: Page) => void; actions: Actions }) {
  const [period, setPeriod] = useState(7)
  const dates = range(period).map(i => dateAt(period - 1 - i))
  const rows = completed(attempts).filter(a => a.start >= new Date(dates[0].toDateString()))
  const published = exams.filter(e => e.published).length
  return <div className="space-y-5">
    <section className="relative isolate flex min-h-[175px] items-center overflow-hidden rounded-xl bg-gradient-to-r from-[#174ac8] via-[#225de5] to-[#2c6bf2] px-5 py-5 text-white sm:px-7">
      <HeroArt/><div className="relative z-10"><div className="mb-1.5 flex items-center gap-2 text-sm font-medium text-blue-50"><Icon name="calendar" size={16}/>{new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' }).format(dateAt()).replace(/^./, s => s.toUpperCase())}</div><h1 className="text-[26px] leading-tight font-bold tracking-[-0.035em] sm:text-[30px]">Tổng quan kỳ thi</h1><p className="mt-1.5 text-sm text-blue-50">Quản lý đề thi và theo dõi kết quả TOEIC Reading.</p><div className="mt-4"><Btn icon="plus" kind="light" onClick={() => go('import')}>Tạo đề thi mới</Btn></div></div>
    </section>
    <Metrics items={[
      { label: 'Tổng số đề thi', value: exams.length, icon: 'file', detail: 'Trong ngân hàng đề thi' },
      { label: 'Đề thi đã xuất bản', value: published, icon: 'verified', detail: `${exams.length - published} đề đang ở bản nháp` },
      { label: 'Tổng số lượt làm bài', value: attempts.length, icon: 'users', detail: `${fmt(completed(attempts).length)} lượt đã kết thúc` },
      { label: 'Số câu đúng trung bình', value: avg(completed(attempts), 'right'), icon: 'target', detail: 'Trên tổng số 100 câu' },
    ]}/>
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
      <section className={`${panel} p-5`}><ChartTitle title="Lượt thi theo ngày" desc="Số lượt làm bài đã kết thúc"><label className="relative flex items-center"><span className="pointer-events-none absolute left-2.5 text-slate-600"><Icon name="calendar" size={15}/></span><select aria-label="Khoảng thời gian" value={period} onChange={e => setPeriod(+e.target.value)} className={`${field} w-auto pl-8 pr-2`}><option value={7}>7 ngày qua</option><option value={14}>14 ngày qua</option><option value={30}>30 ngày qua</option></select></label></ChartTitle><LineChart values={dates.map(d => rows.filter(r => date(r.start) === date(d)).length)} labels={dates.map(shortDate)}/></section>
      <section className={`${panel} @container p-5`}><ChartTitle title="Phân bố kết quả" desc="Theo số câu trả lời đúng"/><div className="mt-5"><Donut items={distribution(rows)} center={fmt(rows.length)} caption="lượt thi"/></div></section>
    </div>
    <section className={`${panel} overflow-hidden`}><div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"><div><h2 className="text-base font-bold tracking-tight">Đề thi gần đây</h2><p className={`mt-1 ${muted}`}>Các đề thi mới nhất trong hệ thống</p></div><Btn kind="ghost" onClick={() => go('exams')}>Xem tất cả <Icon name="arrow" size={16}/></Btn></div><ExamTable rows={exams.slice(0, 4)} actions={actions} compact/></section>
  </div>
}

function ExamList({ exams, go, actions }: { exams: Exam[]; go: (p: Page) => void; actions: Actions }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const rows = exams.filter(e => e.title.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi')) && (status === 'all' || e.published === (status === 'published')))
  return <><Heading title="Quản lý đề thi" desc="Tìm kiếm, chỉnh sửa và xuất bản đề thi TOEIC Reading."><Btn icon="upload" kind="primary" onClick={() => go('import')}>Import đề thi</Btn></Heading>
    <section className={`${panel} overflow-hidden`}><div className="flex flex-wrap items-center justify-between gap-3 p-5"><div className="flex flex-1 flex-wrap gap-3"><label className="relative w-full max-w-sm"><span className="pointer-events-none absolute top-3 left-3 text-slate-600"><Icon name="search" size={18}/></span><input className={`${field} pl-10`} placeholder="Tìm kiếm theo tên đề thi..." aria-label="Tìm kiếm theo tên đề thi" value={query} onChange={e => setQuery(e.target.value)}/></label><select aria-label="Lọc trạng thái" className={`${field} w-auto`} value={status} onChange={e => setStatus(e.target.value)}><option value="all">Tất cả</option><option value="draft">Bản nháp</option><option value="published">Đã xuất bản</option></select></div><span className={muted}>{rows.length} đề thi</span></div><ExamTable rows={rows} actions={actions}/></section></>
}
const th = 'px-4 py-3 text-left font-semibold whitespace-nowrap'
const td = 'px-4 py-2 whitespace-nowrap'
function ImportExam({ done, preview, list }: { done: (file: File) => Promise<Exam>; preview: (e: Exam) => void; list: () => void }) {
  const [step, setStep] = useState(0)
  const [file, setFile] = useState<File | null>(null)
  const [validation, setValidation] = useState<Validation | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)
  const [created, setCreated] = useState<Exam | null>(null)
  const input = useRef<HTMLInputElement>(null)
  function choose(value: File | undefined) {
    if (!value || busy) return
    if (!value.name.toLowerCase().endsWith('.docx') || value.size === 0) { setError('Chọn tệp Word .docx không rỗng.'); setFile(null); return }
    setFile(value); setValidation(null); setError('')
  }
  async function check() {
    if (!file || busy) return
    setBusy(true); setError(''); setValidation(null)
    try { setValidation(await api<Validation>('/figma/validate', { method: 'POST', body: fileBody(file) })); setStep(1) }
    catch (e) { setError(errorText(e)); setStep(1) }
    finally { setBusy(false) }
  }
  async function save() {
    if (!file || !validation || busy) return
    setBusy(true); setError('')
    try { setCreated(await done(file)); setStep(2) } catch (e) { setError(errorText(e)) } finally { setBusy(false) }
  }
  return <><Heading title="Import đề thi mới" desc="Tải tệp Word và kiểm tra dữ liệu trước khi lưu bản nháp."/>
    <div className={`${panel} mx-auto max-w-5xl`}>
      <ol className="grid grid-cols-3 gap-2 border-b border-slate-200 p-4 sm:p-6">{['Tải file Word', 'Kiểm tra dữ liệu', 'Hoàn tất'].map((label, i) => <li key={label} aria-current={i === step ? 'step' : undefined} className={`flex flex-col items-center gap-2 text-center font-semibold sm:flex-row sm:text-left ${i <= step ? 'text-blue-800' : muted}`}><span className={`grid size-8 shrink-0 place-items-center rounded-full ${i <= step ? 'bg-blue-600 text-white' : 'bg-slate-100'}`}>{i < step ? <Icon name="check" size={16}/> : i + 1}</span>{label}</li>)}</ol>
      <div className="p-4 sm:p-6">
        {step === 0 && <><div onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); choose(e.dataTransfer.files[0]) }} className={`grid justify-items-center gap-3 rounded-xl border-2 border-dashed p-8 text-center ${drag ? 'border-blue-500 bg-blue-100' : 'border-blue-200 bg-blue-50/50'}`}><span className="grid size-14 place-items-center rounded-xl bg-blue-100 text-blue-700"><Icon name="cloud" size={27}/></span><h2 className="text-lg font-bold">Kéo thả tệp Word vào đây</h2><p className={muted}>Hoặc chọn tệp từ thiết bị. Chỉ hỗ trợ định dạng .docx.</p><input ref={input} type="file" hidden accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e => { choose(e.target.files?.[0]); e.target.value = '' }}/><Btn icon="upload" disabled={busy} onClick={() => input.current?.click()}>Chọn file</Btn></div>
        <p className={`mt-3 ${muted}`}>Chọn tệp Word đã gắn Tags MSSV 2386400018. Hỗ trợ văn bản, chưa hỗ trợ bảng và hình ảnh.</p>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 font-medium text-red-800">{error}</p>}
        {file && <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 p-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700"><Icon name="file"/></span><div className="min-w-0 flex-1"><p className="font-semibold break-all">{file.name}</p><p className={muted}>{fmt(file.size / 1024)} KB</p></div>{!busy && <IconButton icon="close" label="Bỏ tệp đã chọn" onClick={() => setFile(null)}/>}</div>}
        <div className="mt-6 flex justify-end"><Btn icon="verified" kind="primary" disabled={!file || busy} onClick={() => void check()}>{busy ? 'Đang kiểm tra tệp…' : 'Kiểm tra file'}</Btn></div></>}
        {step === 1 && <><div role={validation ? 'status' : 'alert'} className={`mb-5 flex items-start gap-3 rounded-xl p-4 ${validation ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'}`}><Icon name={validation ? 'verified' : 'info'}/><div><p className="font-bold">{validation ? 'Dữ liệu hợp lệ' : 'Tệp chưa hợp lệ'}</p><p>{validation ? 'Bạn có thể lưu đề thi ở trạng thái Bản nháp.' : error}</p></div></div>
        {validation && <div className="rounded-xl border border-slate-200 p-4"><h2 className="mb-4 text-lg font-bold">{validation.title}</h2><dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[['Thời gian', validation.minutes + ' phút'], ['Tổng số câu hỏi', validation.questions], ['Part 5', validation.parts[0]], ['Part 6', validation.parts[1]], ['Part 7', validation.parts[2]], ['Số nhóm bài đọc', validation.groups], ['Số đoạn đọc', validation.passages], ['Số phương án', validation.answers], ['Số đáp án đúng', validation.questions], ['Số gợi ý', validation.questions]].map(([a,b]) => <div key={a} className="rounded-lg bg-slate-50 p-3"><dt className={muted}>{a}</dt><dd className="mt-1 font-bold">{b}</dd></div>)}</dl></div>}
        {validation && error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-3"><Btn disabled={busy} onClick={() => { setError(''); setStep(0) }}>Quay lại</Btn><Btn icon="check" kind="primary" disabled={!validation || busy} onClick={() => void save()}>{busy ? 'Đang lưu…' : 'Lưu đề thi'}</Btn></div></>}
        {step === 2 && created && <div className="grid justify-items-center gap-3 py-8 text-center" role="status"><span className="grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-700"><Icon name="verified" size={32}/></span><h2 className="text-xl font-bold">Import đề thi thành công</h2><p className={muted}>{created.title} đã được lưu ở trạng thái Bản nháp trong SQL Server.</p><div className="mt-3 flex flex-wrap justify-center gap-3"><Btn onClick={list}>Quay về danh sách</Btn><Btn icon="eye" kind="primary" onClick={() => preview(created)}>Xem trước đề thi</Btn></div></div>}
      </div>
    </div>
  </>
}
function Reading({ group, student, readOnly, edit }: { group: Group; student: boolean; readOnly: boolean; edit: (i: number) => void }) {
  return <section aria-label={`Nhóm bài đọc ${group.id}`} className={`${panel} flex min-w-0 flex-col overflow-hidden`}>
    <div className="border-b border-slate-200 p-4">
      <h2 className="flex items-center gap-2 font-bold"><span className="text-blue-700"><Icon name="book" size={18}/></span>Nhóm bài đọc {group.code || group.id}</h2>
      <p className={`mt-1 ${muted}`}>{group.docs.length} văn bản{!student && (group.shuffle ? ' · Cho phép hoán vị nhóm' : ' · Giữ nguyên thứ tự nhóm')}</p>
    </div>
    {group.instruction && <p className="px-4 pt-3 text-slate-600">{group.instruction}</p>}
    <div tabIndex={0} role="region" aria-label="Nội dung bài đọc" className="max-h-[min(54vh,520px)] space-y-3 overflow-y-auto overscroll-y-contain p-4 focus-visible:outline-offset-[-2px] xl:h-[min(54vh,520px)]">
      {group.docs.map((doc, i) => {
        const [title, ...body] = doc.split('\n')
        return <article key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
            <p className={`font-semibold ${muted}`}>Văn bản {i + 1}</p>
            {!student && !readOnly && <Btn kind="ghost" icon="pencil" onClick={() => edit(i)}>Chỉnh sửa <span className="sr-only">văn bản {i + 1}</span></Btn>}
          </div>
          <div lang="en" className="wrap-break-word">
            <h3 className="font-bold text-blue-900">{title}</h3>
            <p className="mt-2 leading-relaxed whitespace-pre-line">{body.join('\n').split(/(___ \(\d+\))/g).map((text, j) => j % 2 ? <mark key={j} className="inline-block rounded bg-blue-100 px-1.5 font-semibold text-blue-900">{text}</mark> : text)}</p>
          </div>
        </article>
      })}
    </div>
  </section>
}

function PreviewQuestion({ item, selected, student, readOnly, edit }: { item: Question; selected: boolean; student: boolean; readOnly: boolean; edit: () => void }) {
  return <article id={`preview-question-${item.n}`} aria-labelledby={`preview-question-title-${item.n}`} className={`min-w-0 rounded-xl border p-4 sm:p-5 ${selected ? 'border-blue-300 bg-white' : 'border-slate-200 bg-white'}`}>
    <div className="flex flex-wrap items-center justify-between gap-1">
      <span className={`rounded-lg px-2.5 py-1.5 font-semibold ${selected ? 'bg-blue-50 text-blue-800' : 'bg-slate-100 text-slate-700'}`}>Câu {item.n}</span>
      {!student && !readOnly && <Btn kind="ghost" icon="pencil" onClick={edit}>Chỉnh sửa <span className="sr-only">câu {item.n}</span></Btn>}
    </div>
    <h3 id={`preview-question-title-${item.n}`} lang="en" className="mt-3 mb-4 text-base font-bold wrap-break-word">{item.text || 'Chọn phương án phù hợp với chỗ trống trong bài đọc.'}</h3>
    <ol className="space-y-2">{item.options.map((option, i) => {
      const correct = !student && i === item.answer
      return <li key={i} className={`flex min-w-0 items-center gap-3 rounded-lg border px-3 py-2.5 ${correct ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-slate-200'}`}>
        <strong className="shrink-0">{letters[i]}.</strong><span lang="en" className="min-w-0 flex-1 wrap-break-word">{option}</span>
        {correct && <><Icon name="check" size={18}/><span className="sr-only">Đáp án đúng</span></>}
      </li>
    })}</ol>
    {!student && <>
      <div className="mt-4 space-y-1.5 rounded-lg bg-blue-50 p-3 text-blue-950 wrap-break-word">
        <p><strong>Gợi ý:</strong> {item.hint || 'Chưa có'}</p>
      </div>
      <p className={`mt-3 ${muted}`}>Hoán vị đáp án: {item.shuffle ? 'Có' : 'Không'} · {partOf(item.n) === 0 ? `Hoán vị câu hỏi: ${item.independent ? 'Có' : 'Không'}` : 'Giữ thứ tự câu trong nhóm'}</p>
    </>}
  </article>
}

function revealWithin(pane: HTMLElement | null, item: HTMLElement | null, alignStart = false) {
  if (!pane || !item) return
  const outer = pane.getBoundingClientRect(), inner = item.getBoundingClientRect()
  if (alignStart || inner.top < outer.top || inner.bottom > outer.bottom) pane.scrollTop += inner.top - outer.top - 12
}

function Preview({ exam, question, setQuestion, back, edit, publish }: { exam: Exam; question: number; setQuestion: (n: number) => void; back: () => void; edit: (target: EditTarget, n?: number) => void; publish: () => void }) {
  const q = exam.questions.find(q => q.n === question) ?? exam.questions[0]
  const part = partOf(q.n)
  const group = exam.groups.find(g => g.id === q.group)
  const shown = group ? exam.questions.filter(item => item.group === group.id) : [q]
  const index = exam.questions.indexOf(q)
  const [student, setStudent] = useState(false)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const questionsPane = useRef<HTMLDivElement>(null)
  const navigator = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    revealWithin(questionsPane.current, document.getElementById(`preview-question-${q.n}`), true)
    revealWithin(navigator.current, document.getElementById(`preview-nav-${q.n}`))
  }, [q.n, student])

  return <>
    <div className="mb-4"><Btn icon="left" kind="ghost" onClick={back}>Quay lại danh sách đề thi</Btn></div>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div><h1 ref={heading} tabIndex={-1} className="text-[28px] leading-tight font-bold tracking-[-0.035em]">Xem trước đề thi</h1><p className={`mt-1.5 ${muted}`}>Rà soát chính tả, nội dung bài đọc, hình ảnh, câu hỏi và đáp án trước khi xuất bản.</p></div>
      <div className="flex flex-wrap gap-2">
        {!student && !exam.published && <Btn icon="pencil" onClick={() => edit('info')}>Chỉnh sửa <span className="sr-only">thông tin đề thi</span></Btn>}
        {!exam.published && !student && <Btn kind="primary" icon="send" onClick={publish}>Xuất bản đề thi</Btn>}
      </div>
    </div>

    <section aria-label="Thông tin đề thi" className={`${panel} mb-5 flex flex-wrap items-center justify-between gap-4 p-4 sm:px-5`}>
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-blue-50 text-blue-700"><Icon name="file"/></span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1"><h2 className="text-base font-bold wrap-break-word">{exam.title}</h2><Status exam={exam}/></div>
          <div className={`mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 ${muted}`}>
            <span className="inline-flex items-center gap-1.5"><Icon name="file" size={16}/>{exam.questions.length} câu hỏi</span>
            <span className="inline-flex items-center gap-1.5"><Icon name="clock" size={16}/>{exam.time} phút</span>
            <span className="inline-flex items-center gap-1.5"><Icon name="calendar" size={16}/>Ngày tạo: {date(exam.created)}</span>
          </div>
        </div>
      </div>
      <Toggle value={student} change={() => setStudent(!student)} label="Xem như sinh viên"/>
    </section>
    {student && <p role="status" className="mb-4 flex items-center gap-2 rounded-xl bg-blue-50 px-4 py-3 text-blue-900"><Icon name="eye" size={17}/>Đang ẩn đáp án, gợi ý và công cụ chỉnh sửa.</p>}

    <div role="tablist" aria-label="Phần thi" className="mb-4 flex flex-wrap gap-1 border-b border-slate-200">
      {counts.map((count, i) => <button type="button" role="tab" key={i} id={`part-tab-${i}`} aria-controls="part-panel" aria-selected={i === part} tabIndex={i === part ? 0 : -1} ref={el => { tabs.current[i] = el }}
        className={`min-h-11 rounded-t-lg border-b-2 px-3 font-semibold sm:px-4 ${i === part ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-transparent text-slate-600 hover:bg-white'}`}
        onClick={() => { if (i !== part) setQuestion(starts[i]) }}
        onKeyDown={e => { const next = e.key === 'ArrowRight' ? (i + 1) % 3 : e.key === 'ArrowLeft' ? (i + 2) % 3 : e.key === 'Home' ? 0 : e.key === 'End' ? 2 : -1; if (next >= 0) { e.preventDefault(); if (next !== part) setQuestion(starts[next]); tabs.current[next]?.focus() } }}>
        Part {5 + i} <span className="font-medium">({count} câu)</span>
      </button>)}
    </div>

    <div className="grid items-start gap-4 lg:grid-cols-[184px_minmax(0,1fr)] xl:grid-cols-[192px_minmax(0,1fr)]">
      <nav aria-label="Danh sách câu hỏi từ 101 đến 200" className={`${panel} min-w-0`}>
        <div className="border-b border-slate-200 p-4"><h2 className="font-bold">Danh sách câu hỏi</h2><p className={`mt-1 ${muted}`}>Câu 101–200</p></div>
        <div ref={navigator} className="max-h-52 space-y-3 overflow-y-auto overscroll-y-contain p-3 lg:max-h-[485px]">
          {counts.map((count, i) => <div key={i}>
            <p className={`mb-1.5 px-1 font-semibold ${i === part ? 'text-blue-800' : muted}`}>Part {i + 5}</p>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(44px,1fr))] gap-1 lg:grid-cols-3">
              {range(count, starts[i]).map(n => <button type="button" key={n} id={`preview-nav-${n}`} aria-label={`Câu ${n}`} aria-current={q.n === n ? 'true' : undefined} onClick={() => setQuestion(n)}
                className={`min-h-11 min-w-11 rounded-lg font-semibold focus-visible:outline-offset-[-2px] ${q.n === n ? 'bg-blue-600 text-white' : i === part ? 'bg-blue-50 text-blue-900 hover:bg-blue-100' : 'bg-slate-50 text-slate-700 hover:bg-slate-100'}`}>{n}</button>)}
            </div>
          </div>)}
        </div>
      </nav>

      <section id="part-panel" role="tabpanel" aria-labelledby={`part-tab-${part}`} className="min-w-0 space-y-4">
        <p className={`${panel} px-4 py-3 ${muted}`}><strong className="mr-2 text-slate-900">Hướng dẫn</strong>{exam.directions[part]}</p>
        <div className={`grid min-w-0 items-start gap-4 ${group ? 'xl:grid-cols-2' : ''}`}>
          {group && <Reading key={group.id} group={group} student={student} readOnly={exam.published} edit={i => edit({ document: i })}/>}
          <section aria-label="Nội dung câu hỏi" className={`${group ? `${panel} min-w-0 overflow-hidden` : 'min-w-0'}`}>
            {group && <div className="border-b border-slate-200 p-4"><h2 className="font-bold">Câu hỏi trong nhóm</h2><p className={`mt-1 ${muted}`}>{shown.length} câu · {shown.map(item => item.n).join(', ')}</p></div>}
            <div key={group?.id ?? 'single'} ref={questionsPane} tabIndex={group ? 0 : undefined} role={group ? 'region' : undefined} aria-label={group ? 'Cuộn câu hỏi trong nhóm' : undefined} className={group ? 'max-h-[min(54vh,520px)] space-y-3 overflow-y-auto overscroll-y-contain bg-slate-50 p-3 focus-visible:outline-offset-[-2px] xl:h-[min(54vh,520px)]' : undefined}>
              {shown.map(item => <PreviewQuestion key={item.n} item={item} selected={item.n === q.n} student={student} readOnly={exam.published} edit={() => edit('question', item.n)}/>)}
            </div>
          </section>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Btn icon="left" onClick={() => setQuestion(exam.questions[index - 1].n)} disabled={index <= 0}>Câu trước</Btn>
          <p aria-live="polite" className={`font-medium ${muted}`}>Câu {q.n} · {index + 1}/{exam.questions.length}</p>
          <Btn onClick={() => setQuestion(exam.questions[index + 1].n)} disabled={index >= exam.questions.length - 1}>Câu tiếp theo <Icon name="right" size={16}/></Btn>
        </div>
      </section>
    </div>
  </>
}

function Label({ name, children }: { name: string; children: ReactNode }) {
  return <label className="grid content-start gap-1.5 font-semibold">{name}{children}</label>
}
function Toggle({ value, change, label }: { value: boolean; change: () => void; label: string }) {
  return <button type="button" role="switch" aria-checked={value} onClick={change} className="flex min-h-11 items-center gap-3 text-left font-medium"><span aria-hidden="true" className={`relative h-6 w-11 shrink-0 rounded-full ${value ? 'bg-blue-600' : 'bg-slate-500'}`}><span className={`absolute top-1 left-1 size-4 rounded-full bg-white ${value ? 'translate-x-5' : ''}`}/></span>{label}</button>
}
const validQuestion = (q: Question) => (partOf(q.n) === 1 || !!q.text.trim()) && !!q.hint.trim() && q.options.length === 4 && q.options.every(o => !!o.trim()) && q.answer >= 0 && q.answer < 4
function EditExam({ exam, initial, target, save, cancel }: { exam: Exam; initial: number; target: EditTarget; save: (e: Exam, n: number) => Promise<void>; cancel: () => void }) {
  const [draft, setDraft] = useState(exam)
  const [selected, setSelected] = useState(initial)
  const [error, setError] = useState('')
  const q = draft.questions.find(q => q.n === selected) ?? draft.questions[0]
  const part = partOf(q.n)
  const group = draft.groups.find(g => g.id === q.group)
  const documentIndex = typeof target === 'object' ? target.document : null
  const editor = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (target !== 'all') editor.current?.querySelector<HTMLElement>('[data-edit-focus]')?.focus({ preventScroll: true })
  }, [target])
  const update = (fields: Partial<Question>) => setDraft(old => ({ ...old, questions: old.questions.map(item => item.n === q.n ? { ...item, ...fields } : item) }))
  const editGroup = (fields: Partial<Group>) => setDraft(old => ({ ...old, groups: old.groups.map(g => g.id === q.group ? { ...g, ...fields } : g) }))
  const [saving, setSaving] = useState(false)
  function swap(n: number) {
    if (n === q.n || part !== 0 || partOf(n) !== 0) return
    const other = draft.questions.find(item => item.n === n)
    if (!other) return
    const shifted = (item: Question, destination: Question) => ({ ...item, id: destination.id, n: destination.n, group: destination.group })
    setDraft(old => ({ ...old, questions: old.questions.map(item => item.n === q.n ? shifted(item, other) : item.n === n ? shifted(item, q) : item) }))
    setSelected(n)
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    const invalid = draft.questions.find(item => !validQuestion(item))
    if (!draft.title.trim() || draft.title.length > 200 || draft.time !== 75 || draft.directions.some(d => !d.trim())) return setError('Nhập tên đề tối đa 200 ký tự, thời lượng 75 phút và hướng dẫn cả 3 phần.')
    if (invalid) { setSelected(invalid.n); return setError(`Câu ${invalid.n}: cần nội dung (trừ Part 6), đủ 4 phương án, gợi ý và đáp án đúng.`) }
    if (draft.groups.some(g => g.docs.some(doc => !doc.trim()))) return setError('Nội dung của từng văn bản trong nhóm không được để trống.')
    setSaving(true); setError('')
    try { await save({ ...draft, title: draft.title.trim() }, selected) } catch (e) { setError(errorText(e)) } finally { setSaving(false) }
  }
  return <><Heading title={target === 'question' ? `Chỉnh sửa câu ${q.n}` : documentIndex !== null ? `Chỉnh sửa văn bản ${documentIndex + 1}` : 'Chỉnh sửa đề thi'} desc={exam.title}><Btn icon="left" onClick={cancel}>Quay lại xem trước</Btn></Heading><form ref={editor} noValidate onSubmit={submit} className="space-y-4">
    {(target === 'all' || target === 'info') && <section className={`${panel} space-y-4 p-5`}><h2 className="text-base font-bold">Thông tin đề thi</h2><div className="grid gap-4 sm:grid-cols-[2fr_1fr]"><Label name="Tên đề thi"><input data-edit-focus required className={field} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })}/></Label><Label name="Thời gian thi (phút)"><input required className={field} type="number" readOnly value={draft.time}/></Label></div><div className="grid gap-4 xl:grid-cols-3">{draft.directions.map((d, i) => <Label key={i} name={`Hướng dẫn Part ${i + 5}`}><textarea required className={field} rows={2} value={d} onChange={e => setDraft({ ...draft, directions: draft.directions.map((text, k) => k === i ? e.target.value : text) })}/></Label>)}</div></section>}
    {(target === 'all' || target === 'question') && <section className={`${panel} space-y-4 p-5`}><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-base font-bold">Nội dung và đáp án</h2>{target === 'all' && <label className="flex items-center gap-2 font-medium">Chọn câu hỏi<select className={`${field} w-auto`} value={selected} onChange={e => setSelected(+e.target.value)}>{draft.questions.map(item => <option key={item.n} value={item.n}>Câu {item.n}</option>)}</select></label>}</div>
      <div className="grid gap-4 sm:grid-cols-3"><Label name="Số thứ tự câu hỏi"><select aria-describedby="question-order-help" className={field} value={q.n} disabled={part !== 0} onChange={e => swap(+e.target.value)}>{(part === 0 ? range(30, 101) : [q.n]).map(n => <option key={n}>{n}</option>)}</select></Label><Label name="Phần thi"><input className={field} value={`Part ${part + 5}`} readOnly/></Label><Label name="Nhóm bài đọc"><input className={field} value={group ? `Nhóm ${group.code || group.id}` : 'Không áp dụng'} readOnly/></Label></div>
      <p id="question-order-help" className={muted}>Part 5 có thể hoán đổi vị trí câu hỏi. Part 6 và 7 giữ nguyên thứ tự và liên kết nhóm bài đọc.</p>
      <Label name="Nội dung câu hỏi"><textarea data-edit-focus spellCheck lang="en" required className={field} rows={3} value={q.text} onChange={e => update({ text: e.target.value })}/></Label>
      <fieldset><legend className="mb-2 font-bold">Phương án và đáp án đúng</legend><div className="grid gap-3 sm:grid-cols-2">{q.options.map((option, i) => <div key={i} className="flex items-end gap-2"><label title={`Đáp án đúng ${letters[i]}`} className="grid size-11 shrink-0 place-items-center rounded-lg border border-slate-200"><input type="radio" className="size-4 accent-blue-600" name="answer" aria-label={`Đặt ${letters[i]} làm đáp án đúng`} checked={q.answer === i} onChange={() => update({ answer: i })}/></label><div className="min-w-0 flex-1"><Label name={`Phương án ${letters[i]}`}><input required className={field} value={option} onChange={e => update({ options: q.options.map((o, k) => k === i ? e.target.value : o) })}/></Label></div></div>)}</div></fieldset>
      <div className="grid gap-4 sm:grid-cols-2"><Label name="Gợi ý"><textarea className={field} rows={2} value={q.hint} onChange={e => update({ hint: e.target.value })}/></Label></div>
      <div className="flex flex-wrap gap-x-6"><Toggle value={q.shuffle} change={() => update({ shuffle: !q.shuffle })} label="Cho phép hoán vị đáp án"/>{part === 0 && <Toggle value={q.independent} change={() => update({ independent: !q.independent })} label="Cho phép hoán vị câu hỏi độc lập"/>}</div>
    </section>}
    {group && (target === 'all' || documentIndex !== null) && <section className={`${panel} space-y-3 p-5`}><h2 className="text-base font-bold">Bài đọc · Nhóm {group.id} · Part {part + 5}</h2><p className={muted}>Thay đổi văn bản không làm thay đổi liên kết với các câu hỏi trong nhóm.</p>{group.docs.map((text, i) => (documentIndex === null || documentIndex === i) && <Label key={i} name={`Văn bản ${i + 1} / ${group.docs.length}`}><textarea data-edit-focus spellCheck lang="en" required rows={documentIndex === null ? 4 : 8} className={field} value={text} onChange={e => editGroup({ docs: group.docs.map((d, k) => k === i ? e.target.value : d) })}/></Label>)}{group.part === 1 && <p className={muted}>Giữ ký hiệu dạng ___ (1) để vị trí chỗ trống được đánh dấu trong màn hình xem trước.</p>}<Toggle value={group.shuffle} change={() => editGroup({ shuffle: !group.shuffle })} label="Cho phép hoán vị cả nhóm bài đọc"/></section>}
    {error && <p role="alert" className="rounded-lg bg-red-50 p-4 font-semibold text-red-800">{error}</p>}
    <div className="flex justify-end gap-3"><Btn onClick={cancel}>Hủy</Btn><Btn disabled={saving} type="submit" kind="primary" icon="check">{saving ? 'Đang lưu…' : 'Lưu thay đổi'}</Btn></div>
  </form></>
}

function Publish({ exam, close, confirm }: { exam: Exam; close: () => void; confirm: () => Promise<void> }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { const el = dialog.current; el?.showModal(); return () => el?.close() }, [])
  const checks: [string, boolean][] = [
    ['Đủ 100 câu hỏi', exam.questions.length === 100],
    ['Mỗi câu có 4 phương án', exam.questions.every(q => q.options.length === 4 && q.options.every(o => o.trim()))],
    ['Đủ 100 đáp án đúng', exam.questions.length === 100 && exam.questions.every(q => q.answer >= 0 && q.answer < 4)],
    ['Nội dung bài đọc đầy đủ', exam.groups.every(g => g.docs.length > 0 && g.docs.every(doc => doc.trim())) && exam.questions.every(q => partOf(q.n) === 0 || exam.groups.some(g => g.id === q.group && g.part === partOf(q.n)))],
    ['Không có lỗi định dạng', new Set(exam.questions.map(q => q.n)).size === 100 && exam.questions.every(validQuestion)],
  ]
  return <dialog ref={dialog} aria-labelledby="publish-title" onCancel={e => { e.preventDefault(); close() }} className="fixed inset-0 m-auto max-h-[90dvh] w-[min(540px,calc(100%-2rem))] overflow-auto rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/55 sm:p-6">
    <div className="flex items-center justify-between"><span className="grid size-11 place-items-center rounded-xl bg-blue-50 text-blue-700"><Icon name="send"/></span><IconButton icon="close" label="Đóng xác nhận" onClick={close}/></div><h2 id="publish-title" className="mt-3 text-xl font-bold">Xác nhận xuất bản đề thi</h2><div className="mt-4 rounded-xl bg-slate-50 p-4"><p className="font-bold">{exam.title}</p><p className={`mt-1 ${muted}`}>{exam.questions.length} câu hỏi · {exam.time} phút · 3 phần thi</p><p className="mt-2 flex flex-wrap items-center gap-2">Trạng thái hiện tại: <Status exam={exam}/></p></div>
    <ul className="my-4 space-y-2">{checks.map(([label, ok]) => <li key={label} className={`flex items-center gap-2 ${ok ? 'text-emerald-800' : 'text-red-800'}`}><Icon name={ok ? 'verified' : 'info'} size={17}/>{label}{!ok && ' — Chưa đạt'}</li>)}</ul>
    <p className="rounded-lg bg-blue-50 p-3 text-blue-950">Sau khi xuất bản, sinh viên có thể xem và bắt đầu làm bài thi trên ứng dụng di động.</p><p className={`mt-2 ${muted}`}>Đề đã xuất bản sẽ không thể chỉnh sửa.</p><div className="mt-5 flex flex-wrap justify-end gap-2"><Btn disabled={saving} onClick={close}>Hủy</Btn><Btn kind="primary" disabled={saving || checks.some(([, ok]) => !ok)} onClick={() => { setSaving(true); setError(''); void confirm().catch(e => setError(errorText(e))).finally(() => setSaving(false)) }}>{saving ? 'Đang xuất bản…' : 'Xác nhận xuất bản'}</Btn></div>{error && <p role="alert" className="mt-3 text-red-800">{error}</p>}
  </dialog>
}

function Results({ exams, id, select, attempts }: { attempts: Attempt[]; exams: Exam[]; id: number; select: (id: number) => void }) {
  const [offset, setOffset] = useState(0)
  const rows = attempts.filter(r => r.exam === id).sort((a, b) => +b.start - +a.start)
  const finished = completed(rows)
  const distributionRows = distribution(finished)
  const top = range(100, 101).map(n => ({ n, wrong: finished.filter(r => r.errors.includes(n)).length })).filter(r => r.wrong > 0).sort((a, b) => b.wrong - a.wrong || a.n - b.n).slice(0, 10)
  const pageSize = 8
  const formatTime = (d: Date) => `${date(d)} · ${new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(d)}`
  return <><Heading title="Thống kê kết quả thi" desc="Theo dõi hiệu suất và chi tiết các lượt làm bài theo đề thi."><label className="flex flex-wrap items-center gap-2 font-semibold">Chọn đề thi<select className={`${field} w-auto max-w-full`} value={id} onChange={e => { select(+e.target.value); setOffset(0) }}>{exams.map(e => <option key={e.id} value={e.id}>{e.title} · ETS-{String(e.id).padStart(2, '0')}</option>)}</select></label></Heading>
    <div className="space-y-5"><Metrics items={[
      { label: 'Lượt làm bài đã kết thúc', value: finished.length, icon: 'users', detail: 'Đã nộp bài hoặc hết giờ' },
      { label: 'Số câu đúng trung bình', value: avg(finished, 'right'), icon: 'verified', detail: 'Trên 100 câu' },
      { label: 'Số câu sai trung bình', value: avg(finished, 'wrong'), icon: 'target', detail: 'Trên 100 câu' },
      { label: 'Số câu bỏ qua trung bình', value: avg(finished, 'skipped'), icon: 'file', detail: 'Trên 100 câu' },
    ]}/>
    {!finished.length ? <section className={panel}><Empty text="Đề thi này chưa có lượt làm bài đã kết thúc."/></section> : <>
      <div className="grid gap-4 xl:grid-cols-2"><section className={`${panel} p-5`}><ChartTitle title="Phân bố số câu đúng" desc="Số lượt thi trong từng khoảng điểm"/><div className="space-y-3">{[...distributionRows].reverse().map(b => <div key={b.label} className="grid grid-cols-[100px_1fr_40px] items-center gap-2"><span>{b.label}</span><div className="h-3 rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${b.value / Math.max(...distributionRows.map(x => x.value), 1) * 100}%`, background: b.color }}/></div><strong className="text-right">{fmt(b.value)}</strong></div>)}</div></section><section className={`${panel} @container p-5`}><ChartTitle title="Tỷ lệ trả lời" desc="Đúng, sai và bỏ qua trong các lượt đã kết thúc"/><Donut items={[{ label: 'Đúng', value: avg(finished, 'right'), color: '#10b981' }, { label: 'Sai', value: avg(finished, 'wrong'), color: '#ef4444' }, { label: 'Bỏ qua', value: avg(finished, 'skipped'), color: '#f59e0b' }]} center="100%" caption="câu hỏi"/></section></div>
      <section className={`${panel} p-5`}><ChartTitle title="Top 10 câu hỏi có nhiều lượt trả lời sai nhất" desc="Số lượt trả lời sai theo câu hỏi"/><div className="space-y-3">{top.map(row => <div key={row.n} className="grid grid-cols-[64px_1fr_44px] items-center gap-3"><span>Câu {row.n}</span><div className="h-3 rounded-full bg-blue-50"><div className="h-full rounded-full bg-blue-600" style={{ width: `${row.wrong / Math.max(1, top[0].wrong) * 100}%` }}/></div><strong className="text-right">{fmt(row.wrong)}</strong></div>)}</div></section>
    </>}
    <section className={`${panel} overflow-hidden`}><div className="p-5"><h2 className="text-base font-bold">Chi tiết lượt thi</h2><p className={`mt-1 ${muted}`}>{fmt(rows.length)} lượt làm bài</p></div>{rows.length ? <><div className="overflow-x-auto"><table className="w-full"><thead className="border-y border-slate-200 bg-slate-50 text-slate-700"><tr>{['Mã lượt thi', 'Tên sinh viên', 'Thời gian bắt đầu', 'Thời gian nộp bài', 'Số câu đúng', 'Số câu sai', 'Số câu bỏ qua', 'Trạng thái'].map(h => <th key={h} scope="col" className={th}>{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{rows.slice(offset, offset + pageSize).map(r => <tr key={r.id}><td className={`${td} font-semibold`}>{r.id}</td><td className={td}>{r.name}</td><td className={td}>{formatTime(r.start)}</td><td className={td}>{r.end ? formatTime(r.end) : '—'}</td><td className={td}>{r.end ? r.right : '—'}</td><td className={td}>{r.end ? r.wrong : '—'}</td><td className={td}>{r.end ? r.skipped : '—'}</td><td className={`${td} py-3`}><Badge tone={r.status === 'Đã nộp bài' ? 'green' : r.end ? 'amber' : 'blue'}>{r.status}</Badge></td></tr>)}</tbody></table></div><div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4"><p className={muted}>{offset + 1}–{Math.min(offset + pageSize, rows.length)} / {fmt(rows.length)} lượt</p><div className="flex gap-2"><Btn icon="left" disabled={!offset} onClick={() => setOffset(offset - pageSize)}>Trước</Btn><Btn disabled={offset + pageSize >= rows.length} onClick={() => setOffset(offset + pageSize)}>Tiếp <Icon name="right" size={16}/></Btn></div></div></> : <Empty text="Chưa có lượt thi cho đề đã chọn."/>}</section>
    </div>
  </>
}
function ExamTable({ rows, actions, compact = false }: { rows: Exam[]; actions: Actions; compact?: boolean }) {
  const [menu, setMenu] = useState<number | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (menu === null) return
    const dismiss = (e: PointerEvent) => { if (e.target instanceof Node && !ref.current?.contains(e.target)) setMenu(null) }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [menu])
  return <>{rows.length === 0 ? <Empty text="Không tìm thấy đề thi phù hợp."/> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="border-y border-slate-200 bg-slate-50 text-slate-600"><tr>{[...(!compact ? ['Mã đề thi'] : []), 'Tên đề thi', 'Số câu hỏi', compact ? 'Thời gian thi' : 'Thời gian làm bài', 'Ngày tạo', 'Trạng thái', compact ? 'Hành động' : 'Thao tác'].map(h => <th key={h} className={th} scope="col">{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{rows.map(e => <tr key={e.id} className="hover:bg-slate-50/70">{!compact && <td className={`${td} ${muted}`}>ETS-{String(e.id).padStart(2, '0')}</td>}<td className={td}><button className="inline-flex min-h-11 items-center gap-3 text-left font-semibold hover:text-blue-700" onClick={() => actions.preview(e)}><span className="grid size-8 place-items-center rounded-lg bg-blue-50 text-blue-700"><Icon name="file" size={17}/></span>{e.title}</button></td><td className={`${td} ${muted}`}>{e.questionCount ?? e.questions.length} câu</td><td className={`${td} ${muted}`}>{e.time} phút</td><td className={`${td} ${muted}`}>{date(e.created)}</td><td className={td}><Status exam={e}/></td><td className={`${td} py-0`}><div className="flex items-center"><IconButton icon="eye" label={`Xem trước ${e.title}`} onClick={() => actions.preview(e)}/><div ref={menu === e.id ? ref : undefined} onKeyDown={ev => { if (ev.key === 'Escape') { setMenu(null); ref.current?.querySelector('button')?.focus() } }}><IconButton icon="more" label={`Thao tác với ${e.title}`} expanded={menu === e.id} onClick={() => setMenu(menu === e.id ? null : e.id)}/>{menu === e.id && <div className={`grid gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-sm ${compact ? '' : ''}`}>{([{ key: 'preview', label: 'Xem trước', icon: 'eye' }, ...(!e.published ? [{ key: 'edit', label: 'Chỉnh sửa', icon: 'pencil' }] : []), ...(!e.published ? [{ key: 'publish', label: 'Xuất bản', icon: 'send' }] : []), { key: 'stats', label: 'Xem thống kê', icon: 'stats' }] as { key: keyof Actions; label: string; icon: string }[]).map(a => <button key={a.key} className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-left hover:bg-blue-50 hover:text-blue-700" onClick={() => { setMenu(null); actions[a.key](e) }}><Icon name={a.icon} size={16}/>{a.label}</button>)}</div>}</div></div></td></tr>)}</tbody></table></div>}</>
}
