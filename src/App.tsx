import { Component, useEffect, useState, type ReactNode } from 'react'
import { YEAR } from './config'
import { currentTheme, DataProvider, PAGES, useData, useNow, usePage, usePhase, useSetupOpen, useWhen, type PageId } from './components/data'
import { Icon } from './components/Icon'
import { Nudges } from './components/Nudges'
import { Search } from './components/Search'
import { Setup } from './components/Setup'
import { applyTheme } from './components/theme'
import { Toasts } from './components/ui'
import { setSoundEnabled } from './lib/sound'
import { dayScore } from './lib/stats'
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
  const d = useData()
  const boardOnly = d.get('boardOnly')
  const asked = usePage()
  const page = boardOnly ? 'vision' : asked
  const when = useWhen()
  const { today } = useNow()
  const phase = usePhase()
  const [menu, setMenu] = useState(false)
  const [search, setSearch] = useState(false)
  const View = VIEWS[page]
  const { done, total } = dayScore(d.habits, d.ticks, today, d.get('weekStart'))

  useEffect(() => {
    scrollTo(0, 0)
    document.title = `${PAGES.find((p) => p.id === page)!.name} · ${YEAR} Planner`
  }, [page, when])
  useEffect(() => {
    if (boardOnly) return
    const find = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(e.ctrlKey || e.metaKey) || document.querySelector('dialog[open]')) return
      e.preventDefault()
      setSearch(true)
    }
    addEventListener('keydown', find)
    return () => removeEventListener('keydown', find)
  }, [boardOnly])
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
    <div className={`app page-${page} ${boardOnly ? 'board-only' : ''} ${phase === 'night' || phase === 'sunset' ? 'dark-scene' : ''} phase-${phase}`}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
      <Scene id={d.get('scene')} phase={phase} progress={total ? done / total : 0} face={d.get('face') || undefined} />
      {!boardOnly && <><div className={`scrim ${menu ? 'open' : ''}`} onClick={() => setMenu(false)} />
      <nav className={`side ${menu ? 'open' : ''}`} aria-label="Pages" id="side">
        <div className="brand"><strong>{YEAR}</strong><span>{d.get('word')}</span></div>
        <button type="button" title="Ctrl or ⌘ and K" onClick={() => { setMenu(false); setSearch(true) }}><Icon name="search" /><span>Search</span></button>
        {PAGES.map((p) => link(p.id))}
      </nav></>}
      <main id="main" tabIndex={-1}><ErrorBoundary key={`${page}/${when}`}><div className="page"><View /></div></ErrorBoundary></main>
      {!boardOnly && <nav className="tabs" aria-label="Shortcuts">
        {TABS.map(link)}
        <button type="button" aria-expanded={menu} aria-controls="side" onClick={() => setMenu(!menu)}><Icon name="menu" /><span>Menu</span></button>
      </nav>}
      <Nudges />
      {search && <Search onClose={() => setSearch(false)} />}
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
  const continuing = useSetupOpen() && d.get('boardOnly')
  return exists && !continuing ? <Shell /> : <Setup key={String(exists)} more={continuing} />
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
