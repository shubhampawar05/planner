import { Component, useEffect, useState, type ReactNode } from 'react'
import { YEAR } from './config'
import { currentTheme, DataProvider, PAGES, useData, useNow, usePage, usePhase, type PageId } from './components/data'
import { Icon } from './components/Icon'
import { Setup } from './components/Setup'
import { applyTheme } from './components/theme'
import { Toasts } from './components/ui'
import { setSoundEnabled } from './lib/sound'
import { Calendar } from './pages/Calendar'
import { Content } from './pages/Content'
import { Finances } from './pages/Finances'
import { Goals } from './pages/Goals'
import { Health } from './pages/Health'
import { Reset } from './pages/Reset'
import { Settings } from './pages/Settings'
import { Today } from './pages/Today'
import { Vision } from './pages/Vision'
import { Year } from './pages/Year'
import { Scene } from './scene/Scene'
import { startSync } from './sync'

const VIEWS: Record<PageId, () => ReactNode> = { today: Today, calendar: Calendar, health: Health, goals: Goals, finances: Finances, content: Content, vision: Vision, year: Year, reset: Reset, settings: Settings }
const TABS: PageId[] = ['today', 'calendar', 'health', 'goals']

function Message({ title, children }: { title: string; children: ReactNode }) {
  return <main className="message"><div className="card"><h1>{title}</h1>{children}<button className="btn primary" onClick={() => location.reload()}>Reload</button></div></main>
}

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e: unknown) { console.error(e) }
  render() {
    return this.state.failed ? <Message title="Something went wrong"><p>What you typed is saved on this device. Reload to carry on.</p></Message> : this.props.children
  }
}

function Shell() {
  const page = usePage()
  const d = useData()
  const { today } = useNow()
  const phase = usePhase()
  const [menu, setMenu] = useState(false)
  const View = VIEWS[page]
  const done = d.habits.filter((h) => d.ticks.some((t) => t.id === `${h.id}:${today}`)).length

  useEffect(() => {
    scrollTo(0, 0)
    document.title = `${PAGES.find((p) => p.id === page)!.name} · ${YEAR} Planner`
  }, [page])
  useEffect(() => {
    if (!menu) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [menu])

  const link = (id: PageId) => (
    <a key={id} href={`#/${id}`} aria-current={page === id ? 'page' : undefined} onClick={() => setMenu(false)}><Icon name={id} /><span>{PAGES.find((p) => p.id === id)!.name}</span></a>
  )
  return (
    <div className={`app page-${page} ${phase === 'night' || phase === 'sunset' ? 'dark-scene' : ''} phase-${phase}`}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
      <Scene id={d.get('scene')} phase={phase} progress={d.habits.length ? done / d.habits.length : 0} face={d.get('face') || undefined} />
      <div className={`scrim ${menu ? 'open' : ''}`} onClick={() => setMenu(false)} />
      <nav className={`side ${menu ? 'open' : ''}`} aria-label="Pages" id="side">
        <div className="brand"><strong>{YEAR}</strong><span>{d.get('word')}</span></div>
        {PAGES.map((p) => link(p.id))}
      </nav>
      <main id="main" tabIndex={-1}><ErrorBoundary key={page}><div className="page"><View /></div></ErrorBoundary></main>
      <nav className="tabs" aria-label="Shortcuts">
        {TABS.map(link)}
        <button type="button" aria-expanded={menu} aria-controls="side" onClick={() => setMenu(!menu)}><Icon name="menu" /><span>Menu</span></button>
      </nav>
    </div>
  )
}

function Root() {
  const d = useData()
  const theme = currentTheme(d)
  const [sound, motion] = [d.get('sound'), d.get('motion')]
  useEffect(() => applyTheme(theme.c1, theme.c2), [theme.c1, theme.c2])
  useEffect(() => setSoundEnabled(sound), [sound])
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => { document.documentElement.dataset.motion = motion && !query.matches ? 'on' : 'off' }
    apply()
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }, [motion])
  useEffect(() => startSync(), [])
  // Asks the browser not to clear the planner when space runs low, however the planner got here.
  const exists = !!d.get('name')
  useEffect(() => {
    if (exists) void navigator.storage?.persisted?.().then((kept) => kept || navigator.storage.persist()).catch(console.error)
  }, [exists])
  return exists ? <Shell /> : <Setup />
}

export function App() {
  return (
    <ErrorBoundary>
      <DataProvider
        loading={<div className="splash" role="status">Opening your planner…</div>}
        failed={<Message title="Your planner can't open its storage"><p>This browser is blocking saved data. Private windows often do this. Open the planner in a normal window, then reload.</p></Message>}
      >
        <Root />
      </DataProvider>
      <Toasts />
    </ErrorBoundary>
  )
}
