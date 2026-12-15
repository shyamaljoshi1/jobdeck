import { useState } from 'react'
import { ArrowUpRight, Bookmark, FileText, FileX2, MapPin, ChevronDown } from 'lucide-react'
import { applicationStages } from './jobs'

const logos = {
  Cisco: 'cisco.svg', Qualcomm: 'qualcomm.com.png', Google: 'google.com.png',
  Microsoft: 'microsoft.com.png', Amazon: 'amazon.com.png', Salesforce: 'salesforce.svg',
  Uber: 'uber.com.png', Cars24: 'cars24.com.png', 'Cashfree Payments': 'cashfree.com.png',
  KreditBee: 'kreditbee.in.png', Target: 'target.com.png', Visa: 'visa.com.png',
  'Bank of America': 'bankofamerica.com.png', Micron: 'micron.com.png',
}
const external = { target: '_blank', rel: 'noopener noreferrer' }

function dateLabel(date) {
  if (!date) return ''
  const now = new Date()
  const days = (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.parse(date)) / 86400000
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days > 1 && days < 7) return days + ' days ago'
  return new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC',
    year: now.getFullYear() === Number(date.slice(0, 4)) ? undefined : 'numeric' })
}

function StatusPicker({ job, name, overridden, onStatus }) {
  const source = overridden ? 'Saved in this browser' : 'From Google Sheets'
  return <label className="picker job-status" data-status={job.status}
    title={source + ' · Change application status'}>
    <span>{job.status}</span><ChevronDown size={13}/>
    <select aria-label={'Application status for ' + name} value={job.status}
      onChange={event => onStatus(event.target.value)}>
      {!applicationStages.includes(job.status) && <option disabled>{job.status}</option>}
      {applicationStages.map(stage => <option key={stage}>{stage}</option>)}
      {overridden && <option value="">Use sheet status ({job.sheetStatus})</option>}
    </select>
  </label>
}

function JobDetails({ job, overridden }) {
  const fields = [
    ['Location', job.location], ['Work mode', job.mode], ['Experience', job.experience],
    ['Skills', job.skills], ['Compensation', job.salary], ['Job ID', job.jobId],
    ['Date found', job.found], ['Posted', job.posted], ['Deadline', job.deadline],
    ['Status', job.status],
    ['Sheet status', overridden && job.sheetStatus],
  ]
  return <div className="details">
    {job.summary && <p>{job.summary}</p>}
    <dl>{fields.filter(([, value]) => value).map(([name, value]) =>
      <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
    )}</dl>
  </div>
}

export default function JobCard({ job, saved, onSave, overridden, onStatus }) {
  const [open, setOpen] = useState(false)
  const logo = Object.hasOwn(logos, job.company) ? logos[job.company] : null
  const name = job.title + ' at ' + job.company
  const logoContent = logo ? <img src={'./logos/' + logo} alt=""/> : job.company[0]
  const location = job.places.slice(0, 2).join(', ') +
    (job.places.length > 2 ? ' +' + (job.places.length - 2) : '')
  return <article className={'card' + (open ? ' open' : '')}>
    <div className="card-main">
      {job.url
        ? <a href={job.url} {...external} className="logo" aria-label={'Open ' + name}>{logoContent}</a>
        : <div className="logo">{logoContent}</div>}
      <div className="info">
        <h2><button aria-expanded={open} onClick={() => setOpen(!open)}
          title={open ? 'Hide details' : 'Show job details'}>{job.title.replaceAll('_', ' ')}</button></h2>
        <div className="meta">
          <span className="company">{job.company}</span>
          {location && <span className="place" title={job.location}><MapPin size={15}/>{location}</span>}
          {job.found && <time dateTime={job.found} title={'Found ' + job.found}>{dateLabel(job.found)}</time>}
          <div className="badges">
            {job.category && <span className="tag" data-category={job.category}>{job.category}</span>}
            <StatusPicker job={job} name={name} overridden={overridden} onStatus={onStatus}/>
          </div>
        </div>
      </div>
      <div className="actions">
        {job.resume
          ? <a className="button resume" href={job.resume} {...external} title="Open resume" aria-label={'Open resume for ' + name}><FileText/><span>Resume</span></a>
          : <span className="button resume missing" title="No resume link in the sheet"><FileX2/><span>No resume</span></span>}
        {job.url
          ? <a className="button primary" href={job.url} {...external} aria-label={'View job for ' + name}>View job<ArrowUpRight/></a>
          : <span className="button missing">No job link</span>}
      </div>
      <button className="save" aria-label={'Save ' + name} aria-pressed={saved}
        title={saved ? 'Remove from saved' : 'Save job'} onClick={onSave}>
        <Bookmark size={20} fill={saved ? 'currentColor' : 'none'}/>
      </button>
    </div>
    {open && <JobDetails job={job} overridden={overridden}/>}
  </article>
}
