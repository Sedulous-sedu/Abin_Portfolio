// Pure functions shared by the two offline workspaces. Monetary units are fils.
export const stock = [
  ['GL-104', 'Curved windscreen', 12, 3, 184000],
  ['GL-211', 'Front door glass · LH', 8, 2, 92500],
  ['GL-212', 'Front door glass · RH', 6, 4, 92500],
  ['GL-320', 'Rear quarter glass', 14, 0, 67000],
  ['KT-010', 'Installation kit', 32, 8, 12500],
  ['SE-032', 'Window seal', 21, 4, 8500],
].map(([sku, name, onHand, held, price]) => ({ sku, name, onHand, held, price }))

export function parseLines(text) {
  // Keep unrecognised references visible. Quantities must be explicit.
  const out = []
  for (const line of text.split(/[\n;,]+|\band\b/i)) {
    const codes = [...line.matchAll(/\b([A-Z]{2,6})[- ]?(\d{3,6})\b/gi)]
    for (const c of codes) {
      const before = line.slice(0, c.index),
        after = line.slice(c.index + c[0].length)
      const q = before.match(/(?:^|\s)(\d+)\s*(?:x|×|pcs?|units?|of)?\s*$/i)?.[1]
      const post = after.match(/^\s*(?:x|×|qty\s*[:=]?|quantity\s*[:=]?)\s*(\d+)\b/i)?.[1]
      out.push({
        sku: c[1].toUpperCase() + '-' + c[2],
        qty: codes.length === 1 && !(q && post && q !== post) ? q || post || '' : '',
      })
    }
    if (
      !codes.length &&
      /\b(glass|seal|kit|panel|windscreen|window|spare|windshield|glazing|units?|pcs)\b/i.test(line)
    )
      out.push({ sku: '', qty: '' })
  }
  return out.length ? out : [{ sku: '', qty: '' }]
}
export function quote(lines, inventory) {
  const totals = new Map(),
    issues = []
  for (const [i, l] of lines.entries()) {
    const code = l.sku.trim().toUpperCase(),
      n = Number(l.qty)
    if (!inventory.some((s) => s.sku === code))
      issues.push(code ? 'Check reference ' + code : 'Part reference for line ' + (i + 1))
    if (!/^\d{1,5}$/.test(String(l.qty)) || n < 1)
      issues.push('Quantity for ' + (code || 'line ' + (i + 1)))
    else if (inventory.some((s) => s.sku === code)) totals.set(code, (totals.get(code) || 0) + n)
  }
  const rows = [...totals].map(([sku, qty]) => {
    const s = inventory.find((x) => x.sku === sku)
    const available = s.onHand - s.held
    return { ...s, qty, available, short: Math.max(qty - available, 0), amount: qty * s.price }
  })
  const short = rows.reduce((a, r) => a + r.short, 0)
  return {
    rows,
    issues,
    short,
    total: rows.reduce((a, r) => a + r.amount, 0),
    ready: !!rows.length && !issues.length && !short,
  }
}
export function hold(lines, inventory, release = false) {
  const plan = quote(lines, inventory)
  if (plan.issues.length || !plan.rows.length || (!release && !plan.ready))
    throw Error('Resolve all lines before reserving.')
  return inventory.map((s) => {
    const n = plan.rows.find((r) => r.sku === s.sku)?.qty || 0
    const held = s.held + (release ? -n : n)
    if (held < 0 || held > s.onHand) throw Error('Inconsistent stock balance')
    return { ...s, held }
  })
}
export function inventoryCSV(text) {
  const [header, ...lines] = text.trim().split(/\r?\n/)
  if (header.trim() !== 'sku,name,onHand,held,priceAED' || !lines.length || lines.length > 500)
    throw Error('Use the sample CSV header and 1–500 rows.')
  const seen = new Set()
  return lines.map((line, i) => {
    const [sku, name, a, h, p, ...rest] = line.split(',').map((t) => t.trim())
    if (
      rest.length ||
      !/^([A-Z]{2,6})-\d{3,6}$/.test(sku) ||
      seen.has(sku) ||
      !name ||
      name.length > 80 ||
      /^[=+@-]/.test(name) ||
      !/^\d{1,7}$/.test(a) ||
      !/^\d{1,7}$/.test(h) ||
      +h > +a ||
      !/^\d{1,6}(\.\d{1,2})?$/.test(p) ||
      +p <= 0
    )
      throw Error('Check CSV row ' + (i + 2) + ' for an invalid or duplicate item.')
    seen.add(sku)
    return { sku, name, onHand: +a, held: +h, price: Math.round(+p * 100) }
  })
}

// Small transparent local classifier. Each class is represented by a TF-IDF centroid.
const samples = {
  'New enquiry': [
    'please quote price for new civilian vehicles purchase fleet SUVs delivery tender proposal',
    'buy cars cost enquiry availability units budget procurement SUV quotation purchase fleet',
    'looking for a catalogue brochure sales specs pricing new vehicles',
  ],
  Aftercare: [
    'existing order service support repair warranty replacement parts maintenance spare issue',
    'after sales workshop damage window problem vehicle repair technician broken glass',
    'order status tracking delivery update service appointment VIN warranty claim',
  ],
  'Follow-up': [
    'following up previous quotation revised offer sent proposal check back next meeting',
    'call again next week follow up decision pending approval discuss revised quote',
    'callback requested schedule meeting revisit our proposal waiting feedback',
  ],
}
const stop = new Set('please the and for our with next again looking'.split(' '))
const words = (s) => (s.toLowerCase().match(/[a-z]{3,}/g) || []).filter((w) => !stop.has(w))
const docs = Object.values(samples).flat().map(words)
const idf = new Map(
  [...new Set(docs.flat())].map((t) => [
    t,
    1 + Math.log((1 + docs.length) / (1 + docs.filter((d) => d.includes(t)).length)),
  ]),
)
function vector(s) {
  const v = new Map()
  for (const t of words(s)) if (idf.has(t)) v.set(t, (v.get(t) || 0) + idf.get(t))
  const norm = Math.hypot(...v.values()) || 1
  return new Map([...v].map(([k, w]) => [k, w / norm]))
}
const centers = Object.entries(samples).map(([label, group]) => [label, vector(group.join(' '))])
export function classify(s) {
  const input = vector(s)
  const scores = centers
    .map(([label, center]) => {
      const terms = [...input.keys()].filter((t) => center.has(t))
      return { label, terms, score: terms.reduce((a, t) => a + input.get(t) * center.get(t), 0) }
    })
    .sort((a, b) => b.score - a.score)
  const first = scores[0]
  return {
    ...first,
    label: first.score < 0.09 || first.score - scores[1].score < 0.03 ? 'Review' : first.label,
  }
}
export function extract(s) {
  const get = (re) => s.match(re)?.[1]?.trim() || ''
  return {
    route: classify(s).label,
    email: get(/([\w.+-]+@[\w.-]+\.[a-z]{2,})/i),
    units: get(/\b([1-9]\d{0,3})\s*(?:civilian |armou?red )?(?:vehicles?|cars?|SUVs?|units?|vans?)\b/i),
    market: get(/(?:destination|market|deliver(?:y)? to)\s*[:=]?\s*([a-z ]{2,32})(?=[.,;\n]|$)/i),
    ref: get(/\b(?:order|ref|reference)\s*(?:no\.?)?\s*[:#]?\s*([A-Z]{1,5}-\d{2,9})\b/i),
    timeline:
      get(/\b(?:within|in)\s+(\d+\s+(?:weeks?|months?|days?))\b/i) || get(/\bby\s+(\d{4}-\d\d-\d\d)\b/i),
  }
}
export function review(r, today) {
  const service = r.route === 'Aftercare'
  const fields = {
    email: 'contact email',
    ...(service
      ? { ref: 'order reference' }
      : { units: 'vehicle quantity', market: 'delivery market', timeline: 'target timeline' }),
  }
  const gaps = Object.keys(fields)
    .filter(
      (k) =>
        !String(r[k] || '').trim() ||
        (k === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r[k])) ||
        (k === 'units' && !/^[1-9]\d{0,3}$/.test(r[k])),
    )
    .map((k) => fields[k])
  const closed = r.stage === 'Closed'
  const due = closed
    ? 'Closed'
    : !r.due
      ? 'Unscheduled'
      : r.due < today
        ? 'Overdue'
        : r.due === today
          ? 'Today'
          : 'Upcoming'
  const action = closed
    ? 'No further action'
    : r.route === 'Review'
      ? 'Confirm the enquiry type'
      : gaps.length
        ? 'Request ' + gaps.join(', ')
        : service
          ? 'Pass to aftercare'
          : r.route === 'Follow-up'
            ? 'Check the last proposal'
            : 'Arrange a sales call'
  return {
    due,
    gaps,
    action,
    complete: Math.round(100 * (1 - gaps.length / Object.keys(fields).length)),
  }
}
export const today = (delta = 0) =>
  new Date(Date.now() + 4 * 3600000 + delta * 86400000).toISOString().slice(0, 10)
export function calendar(r) {
  const clean = (s) =>
    s
      .replaceAll('\\', '\\\\')
      .replace(/[\r\n]+/g, ' ')
      .replace(/[,;]/g, '\\$&')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Relay//Sales desk//EN',
    'BEGIN:VEVENT',
    'UID:' + r.id + '-' + r.due + '@relay.example',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
    'DTSTART;VALUE=DATE:' + r.due.replaceAll('-', ''),
    'SUMMARY:' + clean('Follow up with ' + r.name),
    'DESCRIPTION:' + clean(r.owner + ' / ' + r.route),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}

// Rank catalogue names with BM25. Suggestions never modify a request.
export function suggest(text, items) {
  const tokens = (s) =>
    s
      .toLowerCase()
      .replace(/\bleft\b/g, 'lh')
      .replace(/\bright\b/g, 'rh')
      .replace(/windshield/g, 'windscreen')
      .match(/[a-z]{2,}/g) || []
  const query = new Set(tokens(text))
  const names = items.map((x) => tokens(x.name))
  const avg = names.reduce((n, v) => n + v.length, 0) / names.length || 1
  const df = new Map()
  for (const name of names) for (const term of new Set(name)) df.set(term, (df.get(term) || 0) + 1)
  return items
    .map((item, i) => {
      const terms = names[i].filter((t) => query.has(t))
      let score = 0
      for (const term of new Set(terms)) {
        const count = terms.filter((x) => x === term).length
        const weight = Math.log(1 + (items.length - df.get(term) + 0.5) / (df.get(term) + 0.5))
        score += (weight * count * 2.2) / (count + 1.2 * (0.25 + (0.75 * names[i].length) / avg))
      }
      return { ...item, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
}
