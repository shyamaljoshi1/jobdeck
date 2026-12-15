import { useEffect, useRef, useState } from 'react'
import { ArrowDownWideNarrow, Bookmark, BriefcaseBusiness, ChevronDown, FileText, LayoutGrid, List, MapPin,
  RefreshCw, Search, SearchX, X, CircleCheck, CircleOff, Layers, Moon, Sun } from 'lucide-react'
import JobCard from './JobCard'
import JobdeckMark from './JobdeckMark'
import { fetchJobs } from './sheet'
import { applicationStages, changeStatus, filterJobs, withStatuses } from './jobs'

const emptyFilters = { query: '', category: '', city: '', sort: 'Newest first' }
const sortOptions = ['Newest first', 'Oldest first', 'Company A–Z']
const unique = values => Array.from(new Set(values.filter(Boolean))).sort()

function readView() {
  try { return localStorage.getItem('jobdeck:view') === 'grid' ? 'grid' : 'list' }
  catch { return 'list' }
}

function readSaved() {
  try { return new Set(JSON.parse(localStorage.getItem('jobdeck:saved') || '[]')) }
  catch { return new Set() }
}

function readStatuses() {
  try { return new Map(JSON.parse(localStorage.getItem('jobdeck:statuses') || '[]')) }
  catch { return new Map() }
}

// A tab reload can render the previous results while Google prepares a fresh export.
function readSession() {
  try {
    const data = JSON.parse(sessionStorage.getItem('jobdeck:sheet-v1'))
    if (Array.isArray(data?.jobs) && Date.now() - data.synced < 3600000) return data
  } catch { /* Storage is optional. */ }
  return { jobs: [], synced: 0 }
}

function useJobs() {
  const [{jobs, synced}, setSheet] = useState(readSession)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState(false)
  const [now, setNow] = useState(Date.now)
  const fetching = useRef(false)
  const lastAttempt = useRef(0)
  async function refresh() {
    if (fetching.current) return
    fetching.current = true
    lastAttempt.current = Date.now()
    setBusy(true)
    setError(false)
    try {
      const data = { jobs: await fetchJobs(), synced: Date.now() }
      setSheet(data)
      setNow(data.synced)
      try { sessionStorage.setItem('jobdeck:sheet-v1', JSON.stringify(data)) }
      catch { /* Always show the fresh results even if the tab cannot cache them. */ }
    } catch {
      setError(true)
    } finally {
      setBusy(false)
      fetching.current = false
    }
  }
  useEffect(() => {
    refresh()
    const clock = setInterval(() => setNow(Date.now()), 30000)
    const check = () => {
      if (!document.hidden && Date.now() - lastAttempt.current >= 300000) refresh()
    }
    const timer = setInterval(check, 30000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(clock)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  const minutes = Math.floor((now - synced) / 60000)
  const label = busy ? 'Syncing…' : error ? 'Sync failed' : minutes < 1 ? 'Synced just now' : 'Synced ' + minutes + 'm ago'
  return { jobs, label, refresh, busy, error, synced }
}

function ThemeToggle() {
  const [theme, setTheme] = useState(
    () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  )

  function selectTheme(next) {
    document.documentElement.dataset.theme = next
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.content = next === 'dark' ? '#161618' : '#ededf0'
    setTheme(next)
    try { localStorage.setItem('jobdeck:theme', next) }
    catch { /* Keep the theme for the current page. */ }
  }

  return <div className="theme-toggle" data-active={theme} role="group" aria-label="Theme">
    <button type="button" aria-label="Light theme" title="Light theme"
      aria-pressed={theme === 'light'} onClick={() => selectTheme('light')}>
      <Sun size={16}/><span>Light</span>
    </button>
    <button type="button" aria-label="Dark theme" title="Dark theme"
      aria-pressed={theme === 'dark'} onClick={() => selectTheme('dark')}>
      <Moon size={16}/><span>Dark</span>
    </button>
  </div>
}

function Picker({ icon: Icon, label, value, options, onChange, sort = false }) {
  return <label className={(sort ? 'sort' : 'control') + ' picker' + (value && !sort ? ' chosen' : '')}>
    <Icon size={sort ? 17 : 19}/>
    <span>{value || label}</span>
    <ChevronDown size={16}/>
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
      {!sort && <option value="">{label}</option>}
      {options.map(option => <option key={option}>{option}</option>)}
    </select>
  </label>
}

export default function App() {
  const { jobs: rows, label, refresh, busy, error, synced } = useJobs()
  const [statuses, setStatuses] = useState(readStatuses)
  const [notice, setNotice] = useState(null)
  const [stage, setStage] = useState('Applied')
  const jobs = withStatuses(rows, statuses)
  const [view, setView] = useState(readView)
  const [saved, setSaved] = useState(readSaved)
  const [savedOnly, setSavedOnly] = useState(false)
  const [tab, setTab] = useState('All jobs')
  const [phase, setPhase] = useState(0)
  const [filters, setFilters] = useState(emptyFilters)
  const input = useRef(null)
  const update = changes => setFilters(old => ({ ...old, ...changes }))
  const pulse = () => setPhase(current => current === 1 ? 2 : 1)
  const savedJobs = jobs.filter(job => saved.has(job.id))
  const pool = savedOnly ? savedJobs : jobs
  const filtered = filterJobs(pool, filters)
  const tabs = [
    ['All jobs', BriefcaseBusiness, filtered],
    ['With resume', FileText, filtered.filter(job => job.resume)],
    ['Closed', CircleOff, filtered.filter(job => job.status === 'Closed')],
  ]
  const stages = [...new Set([...applicationStages, ...jobs.map(job => job.status), stage])]
  const matchingStage = filtered.filter(job => job.status === stage)
  const results = tab === 'status' ? matchingStage : tabs.find(([name]) => name === tab)[2]
  const active = filters.query || filters.city || filters.category
  const companies = unique(pool.map(job => job.company)).length

  function updateStatus(job, value, undo = false) {
    const next = changeStatus(statuses, job.id, value)
    setStatuses(next)
    let message = value ? `${job.company} · ${value} saved in this browser` : `${job.company} · Using sheet status`
    try { localStorage.setItem('jobdeck:statuses', JSON.stringify([...next])) }
    catch { message = 'Browser storage unavailable. Changes will last until reload.' }
    setNotice({ message, job, previous: statuses.get(job.id), undo })
  }

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 5000)
    return () => clearTimeout(timer)
  }, [notice])

  function changeView(next) {
    if (next === view) return
    setView(next)
    pulse()
    try { localStorage.setItem('jobdeck:view', next) }
    catch { /* Keep the selected view in memory when storage is unavailable. */ }
  }

  function selectTab(next) {
    if (next === tab) return
    setTab(next)
    pulse()
  }

  function reset(only) {
    setFilters(emptyFilters)
    setTab('All jobs')
    setStage('Applied')
    setSavedOnly(only)
    pulse()
  }

  function toggleSaved(id) {
    const next = new Set(saved)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSaved(next)
    try { localStorage.setItem('jobdeck:saved', JSON.stringify([...next])) }
    catch { /* Browser storage may be disabled. Keep this session usable. */ }
  }

  useEffect(() => {
    function focusSearch(e) {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !['INPUT', 'SELECT'].includes(e.target.tagName)) {
        e.preventDefault()
        input.current.focus()
      }
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])

  function tabButton([name, Icon, items]) {
    return <button key={name} aria-pressed={name === tab} onClick={() => selectTab(name)}>
      <Icon size={17}/>{savedOnly && name === 'All jobs' ? 'All saved' : name}<span>{items.length}</span>
    </button>
  }

  return <>
    <header><div className="wrap top">
      <button className="brand" onClick={() => reset(false)} aria-label="Jobdeck home">
        <JobdeckMark/>Jobdeck
      </button>
      <span role="status" className={'sync-status' + (error ? ' offline' : '') + (busy ? ' sr-only' : '')}>
        {label}
      </span>
      <button className="button sync" disabled={busy} onClick={refresh}
        title="Sync jobs from Google Sheets">
        {busy ? <JobdeckMark moving/> : <RefreshCw/>}
        {busy ? 'Syncing…' : 'Sync now'}
      </button>
      <button className="button saved" aria-label={'Saved ' + savedJobs.length} aria-pressed={savedOnly} onClick={() => reset(!savedOnly)}>
        <Bookmark fill={savedOnly ? 'currentColor' : 'none'}/><span>Saved</span><b>{savedJobs.length}</b>
      </button>
      <ThemeToggle/>
    </div></header>
    <main className="wrap">
      <section className="hero">
        <h1>{savedOnly ? 'Your saved ' : 'Find your '}<span>{savedOnly ? 'jobs' : 'next role'}.</span></h1>
        <p>{!synced ? (error && !busy ? 'Unable to load openings' : 'Loading openings…') :
          <><strong>{pool.length}</strong> {savedOnly ? 'saved ' : ''}{pool.length === 1 ? 'job opening' : 'job openings'} across <strong>{companies}</strong> {companies === 1 ? 'company' : 'companies'}</>}</p>
      </section>
      <section className="filters" aria-label="Search and filter jobs">
        <div className="search control">
          <Search size={21}/>
          <input ref={input} value={filters.query} placeholder="Search by role, company, or skill" aria-label="Search by role, company, or skill"
            onChange={e => update({query:e.target.value})} onKeyDown={e => {if (e.key === 'Escape') update({query:''})}}/>
          {filters.query ? <button aria-label="Clear search" onClick={() => {update({query:''}); input.current.focus()}}><X size={18}/></button> : <kbd>/</kbd>}
        </div>
        <Picker icon={MapPin} label="All locations" value={filters.city} options={unique(pool.flatMap(job => job.places))}
          onChange={city => { update({city}); pulse() }}/>
        <Picker icon={Layers} label="All categories" value={filters.category} options={unique(pool.map(job => job.category))}
          onChange={category => { update({category}); pulse() }}/>
      </section>
      <div className="toolbar">
        <div className="tabs">
          {tabs.slice(0, 2).map(tabButton)}
          <div className="stage-filter">
            <button aria-pressed={tab === 'status'} onClick={() => selectTab('status')}>
              <CircleCheck size={17}/>{stage}<span>{matchingStage.length}</span>
            </button>
            <label className="picker" title="Filter by application status">
              <ChevronDown size={16}/>
              <select aria-label="Filter by application status" value={tab === 'status' ? stage : ''}
                onChange={event => { setStage(event.target.value); setTab('status'); pulse() }}>
                <option value="" disabled>Application status</option>
                {stages.map(value => <option key={value} value={value}>
                  {value} ({filtered.filter(job => job.status === value).length})
                </option>)}
              </select>
            </label>
          </div>
          {tabButton(tabs[2])}
        </div>
        <div className="display-tools">
          <Picker icon={ArrowDownWideNarrow} label="Sort jobs" value={filters.sort} options={sortOptions}
            onChange={sort => { update({sort}); pulse() }} sort/>
          <div className="view-toggle" data-active={view} role="group" aria-label="Job layout">
            <button aria-label="List view" title="List view" aria-pressed={view === 'list'}
              onClick={() => changeView('list')}><List size={18}/></button>
            <button aria-label="Grid view" title="Grid view" aria-pressed={view === 'grid'}
              onClick={() => changeView('grid')}><LayoutGrid size={17}/></button>
          </div>
        </div>
      </div>
      {(active || savedOnly) && <div className="summary">
        <span>{results.length} {results.length === 1 ? 'result' : 'results'}</span>
        {active && <button onClick={() => { setFilters(emptyFilters); pulse() }}>Clear filters <X size={15}/></button>}
        {savedOnly && <button onClick={() => reset(false)}>Show all jobs</button>}
      </div>}
      <section className="results" data-view={view} data-phase={phase} aria-label="Job openings" aria-busy={busy}>
        {error && <div className="error" role="alert">
          {synced ? 'Refresh failed. Showing the last successful sync.' : 'Couldn’t load jobs. Check your connection and sheet access.'}
          <button disabled={busy} onClick={refresh}>{busy ? 'Syncing…' : 'Retry'}</button>
        </div>}
        {!synced && busy && <div className="job-loader">
          <JobdeckMark moving/>Loading jobs from Google Sheets…
        </div>}
        {synced > 0 && results.map(job =>
          <JobCard key={job.id + ':' + job.row} job={job} saved={saved.has(job.id)} onSave={() => toggleSaved(job.id)}
            overridden={statuses.has(job.id)} onStatus={value => updateStatus(job, value)}/>
        )}
        {synced > 0 && !results.length && <div className="empty">
          <SearchX size={30}/>
          <h2>{!pool.length ? (savedOnly ? 'No saved jobs yet' : 'No openings yet') : 'No matching jobs'}</h2>
          <p>{!pool.length ? (savedOnly ? 'Use the bookmark on a job to save it here.' : 'Check back for new roles.') : 'Try another search or clear your filters.'}</p>
          {!!pool.length && <button className="button primary" onClick={() => reset(savedOnly)}>Reset filters</button>}
        </div>}
      </section>
    </main>
    {notice && <div className="status-notice" role="status">
      {notice.message}
      {!notice.undo && <button onClick={() => updateStatus(notice.job, notice.previous, true)}>Undo</button>}
      <button aria-label="Dismiss status update" onClick={() => setNotice(null)}><X size={16}/></button>
    </div>}
  </>
}
