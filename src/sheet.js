import { unzipSync, strFromU8 } from 'fflate'
import { toJob } from './jobs'

export const sheetUrl = 'https://docs.google.com/spreadsheets/d/11wz_nwOe8gnQDfsVIEjWD8a-aq5zM0_TyEXoEk47rEg'

// CSV drops the target URL when a cell displays a filename or a job title.
// The XLSX export keeps these links in the worksheet's relationships file.
export function parseWorkbook(bytes) {
  const entries = unzipSync(bytes, {
    filter: entry => /^xl\/(sharedStrings.xml|worksheets\/(sheet1.xml|_rels\/sheet1.xml.rels))$/.test(entry.name),
  })
  const read = path => {
    const data = entries['xl/' + path]
    if (!data) return null
    const doc = new DOMParser().parseFromString(strFromU8(data), 'application/xml')
    if (doc.querySelector('parsererror')) throw new Error('Invalid worksheet XML')
    return doc
  }

  const sheet = read('worksheets/sheet1.xml')
  if (!sheet) throw new Error('Missing job worksheet')
  const shared = read('sharedStrings.xml')
  const strings = Array.from(shared?.querySelectorAll('si') || [], el => el.textContent.trim())
  const relations = read('worksheets/_rels/sheet1.xml.rels')
  const urls = new Map()
  relations?.querySelectorAll('Relationship').forEach(el => {
    if (el.getAttribute('Type')?.endsWith('/hyperlink')) {
      urls.set(el.getAttribute('Id'), el.getAttribute('Target'))
    }
  })
  const links = new Map()
  sheet.querySelectorAll('hyperlink').forEach(el => {
    links.set(el.getAttribute('ref'), urls.get(el.getAttribute('r:id')))
  })

  const headers = new Map()
  const jobs = []
  for (const row of sheet.querySelectorAll('sheetData > row')) {
    const cells = Object.create(null)
    for (const cell of row.children) {
      const ref = cell.getAttribute('r')
      if (!ref) continue
      const col = ref.replace(/\d+$/, '')
      const raw = cell.querySelector('v, is')?.textContent?.trim()
      if (!raw && !links.has(ref)) continue
      const value = cell.getAttribute('t') === 's' ? strings[Number(raw)] : raw
      if (row.getAttribute('r') === '1') headers.set(col, value)
      else if (headers.has(col)) cells[headers.get(col)] = { value, href: links.get(ref) }
    }
    const job = toJob(cells)
    if (job) jobs.push({ ...job, row: row.getAttribute('r') })
  }
  const names = [...headers.values()]
  if (!['Company', 'Job Title', 'Application Link', 'Tailored Resume'].every(name => names.includes(name))) {
    throw new Error('Missing job columns')
  }
  return jobs
}

export async function fetchJobs() {
  const res = await fetch(sheetUrl + '/export?format=xlsx&gid=0', {
    credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(20000),
  })
  if (!res.ok) throw new Error('Sheet request failed')
  return parseWorkbook(new Uint8Array(await res.arrayBuffer()))
}
