import { test } from 'node:test'
import assert from 'node:assert/strict'
import { changeStatus, cities, filterJobs, sheetDate, toJob, webLink, withStatuses } from '../src/jobs.js'

const row = {
  'Company': { value: 'Example' },
  'Job Title': { value: 'Software Engineer' },
  'Location': { value: 'Bangalore / Hyderabad, India (verify)' },
  'Application Link': { value: 'Apply here', href: 'https://example.com/apply' },
  'Tailored Resume': { value: 'example.pdf', href: 'https://example.com/cv.pdf' },
  'Role Category': { value: 'Software' },
  'Status': { value: 'Not Applied' },
  'Required Skills': { value: 'Python, Go' },
}

test('reads the hyperlink under a display label and preserves status', () => {
  const job = toJob(row)
  assert.equal(job.url, 'https://example.com/apply')
  assert.equal(job.resume, 'https://example.com/cv.pdf')
  assert.equal(job.applied, false)
  assert.equal(toJob({...row, Status: {value:'Applied'}}).applied, true)
  assert.equal(toJob({}), null)
})

test('status changes are per job and survive sorting and a new sheet read', () => {
  const job = toJob(row)
  const other = { ...job, id: 'another-url' }
  const applied = changeStatus(new Map(), job.id, 'Applied')
  const shortlisted = changeStatus(applied, job.id, 'Shortlisted')
  assert.equal(withStatuses([job], applied)[0].applied, true)
  const stored = new Map(JSON.parse(JSON.stringify([...shortlisted])))
  const refreshed = withStatuses([other, { ...job, status: 'Interviewing' }], stored)
  assert.deepEqual(refreshed.map(item => item.status), ['Not Applied', 'Shortlisted'])
  assert.equal(refreshed[1].applied, false)
  assert.equal(refreshed[1].sheetStatus, 'Interviewing')
  assert.equal(job.status, 'Not Applied')
})

test('removing an override follows the latest sheet status and handles custom or blank stages', () => {
  const job = toJob(row)
  const applied = changeStatus(new Map(), job.id, 'Applied')
  const closed = changeStatus(applied, job.id, 'Closed')
  assert.equal(withStatuses([job], closed)[0].status, 'Closed')
  const reset = changeStatus(closed, job.id, '')
  assert.equal(reset.has(job.id), false)
  for (const [status, expected] of [['', 'Not Applied'], [' applied ', 'Applied'], [' closed ', 'Closed'], ['On hold', 'On hold']]) {
    assert.equal(withStatuses([{ ...job, status }], reset)[0].status, expected)
  }
})

test('rejects unsupported link schemes and never guesses a missing resume URL', () => {
  assert.equal(webLink('javascript:alert(1)', 'example.pdf'), '')
  assert.equal(webLink(null, 'https://example.com/job'), 'https://example.com/job')
  assert.equal(toJob({...row, 'Tailored Resume': {value:'file.pdf'}}).resume, '')
})

test('normalizes both date representations in the sheet', () => {
  assert.equal(sheetDate('46371.0'), '2026-12-15')
  assert.equal(sheetDate('2026-12-13'), '2026-12-13')
  assert.equal(sheetDate(''), '')
})

test('handles multiple locations, different city spellings, and combined filters', () => {
  assert.deepEqual(cities('Bengaluru, KA; Chennai, TN; Bangalore, India'), ['Bengaluru','Chennai'])
  const job = toJob(row)
  const filters = { query: 'python BANGALORE', city: 'Hyderabad', category:'Software' }
  assert.deepEqual(filterJobs([job], filters), [job])
  assert.deepEqual(filterJobs([job], {...filters, category:'AI'}), [])
})

test('sorts by date found and keeps undated rows last', () => {
  const job = toJob(row)
  const first = {...job, found:'2026-12-13'}
  const last = {...job, found:'2026-12-15'}
  const jobs = [first, job, last]
  assert.deepEqual(filterJobs(jobs, {query:'',sort:'Newest first'}), [last, first, job])
  assert.deepEqual(filterJobs(jobs, {query:'',sort:'Oldest first'}), [first, last, job])
})
