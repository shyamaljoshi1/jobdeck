export const applicationStages = [
  'Not Applied', 'Applied', 'Shortlisted', 'Interviewing', 'Offer Received', 'Rejected', 'Withdrawn', 'Closed',
]

export function sheetStatus(value) {
  const status = value?.trim() || 'Not Applied'
  return applicationStages.find(stage => stage.toLowerCase() === status.toLowerCase()) || status
}

// Keep the cached sheet untouched so removing a local change always reveals the latest sync.
export function withStatuses(jobs, overrides) {
  return jobs.map(job => {
    const source = sheetStatus(job.status)
    const local = overrides.get(job.id)
    const status = applicationStages.includes(local) ? local : source
    return { ...job, sheetStatus: source, status, applied: status === 'Applied' }
  })
}

export function changeStatus(overrides, id, stage) {
  const next = new Map(overrides)
  if (applicationStages.includes(stage)) next.set(id, stage)
  else next.delete(id)
  return next
}

export function webLink(...values) {
  for (const value of values) {
    if (!/^https?:\/\//i.test(value?.trim())) continue
    try {
      return new URL(value).href
    } catch {
      // An invalid link may still have a usable plain-text URL alongside it.
    }
  }
  return ''
}

export function sheetDate(value) {
  if (!value) return ''
  if (/^\d{5}(?:\.\d+)?$/.test(value)) {
    return new Date((Number(value) - 25569) * 86400000).toISOString().slice(0, 10)
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''
}

export function cities(location) {
  const parts = location.replace(/\([^)]*\)/g, '').split(/;|\//)
  return [...new Set(parts.map(part => {
    const city = part.split(/,| — /)[0].trim()
    return /^bangalore$/i.test(city) ? 'Bengaluru' : city
  }).filter(Boolean))]
}

export function toJob(cells) {
  const get = name => cells[name]?.value || ''
  const link = name => webLink(cells[name]?.href, get(name))
  const title = get('Job Title')
  const company = get('Company')
  if (!title || !company) return null

  const location = get('Location')
  const url = link('Application Link')
  const jobId = get('Job ID')
  const id = url || [company, title, location, jobId].join('|')
  const category = get('Role Category')
  const skills = get('Required Skills')
  const places = cities(location)
  const status = get('Status')
  return {
    id, title, company, category, url, jobId, location, places, skills, status,
    applied: /^applied$/i.test(status),
    resume: link('Tailored Resume'),
    found: sheetDate(get('Date Found')),
    posted: sheetDate(get('Posted Date')),
    deadline: sheetDate(get('Application Deadline')),
    mode: get('Work Mode'),
    experience: get('Experience Required'),
    summary: get('Job Description Summary'),
    salary: get('Package / CTC (if stated)'),
    search: [title, company, category, skills, location, ...places, jobId, get('Work Mode')].join(' ').toLowerCase().replace(/\bbangalore\b/g, 'bengaluru'),
  }
}

export function filterJobs(jobs, { query, city, category, sort }) {
  const terms = query.toLowerCase().replace(/\bbangalore\b/g, 'bengaluru').trim().split(/\s+/)
  const results = jobs.filter(job =>
    (!city || job.places.includes(city)) &&
    (!category || job.category === category) &&
    terms.every(term => job.search.includes(term))
  )
  return results.sort((a, b) => {
    if (sort === 'Company A–Z') return a.company.localeCompare(b.company)
    if (!a.found || !b.found) return Number(!!b.found) - Number(!!a.found)
    const order = a.found.localeCompare(b.found) || a.posted.localeCompare(b.posted)
    return sort === 'Oldest first' ? order : -order
  })
}
