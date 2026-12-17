import { classify, extract, review, calendar, today } from '../engine.mjs'
import {
  $,
  esc,
  save,
  load,
  mount,
  metrics,
  field,
  modal,
  download,
  copy,
  toast,
  select,
} from '../ui.mjs'

const key = 'relay-desk-v1'
const routes = ['Review', 'New enquiry', 'Follow-up', 'Aftercare']
const stages = ['Inbox', 'Contacted', 'Qualified', 'Handed over', 'Closed']
const channels = ['Phone', 'Web form', 'Email', 'Referral']
function make(name, note, channel, id, days = 0, owner = 'Unassigned') {
  return {
    id,
    name,
    note,
    channel,
    ...extract(note),
    stage: 'Inbox',
    owner,
    due: today(days),
    events: [{ text: 'Enquiry captured · ' + channel, date: today(Math.min(days, 0)) }],
  }
}
function seed() {
  const records = [
    make(
      'Northline Mobility',
      'Following up on our previous proposal for 2 vehicles. Market: Bahrain. Please call again next week. buyer@northline.example',
      'Phone',
      'LD-307',
      -1,
      'Mira',
    ),
    make(
      'Atlas Fleet',
      'We need a quotation for 6 civilian SUVs. Market: Oman. Delivery within 8 weeks. ops@atlas.example',
      'Web form',
      'LD-306',
      0,
      'Amal',
    ),
    make(
      'Bay Services',
      'Warranty repair for order SO-145. VIN pending. desk@bay.example',
      'Email',
      'LD-305',
      0,
      'Mira',
    ),
    make(
      'Orchid Hotels',
      'Please quote a new fleet of 4 SUVs. Destination: UAE. concierge@orchid.example',
      'Referral',
      'LD-304',
      1,
    ),
    make('Fjord Travel', 'Could someone get in touch?', 'Phone', 'LD-303', 2),
    make(
      'Valley Group',
      'Following up on the revised offer for 3 vehicles. Market: UAE. Delivery within 3 months. admin@valley.example',
      'Email',
      'LD-302',
      4,
      'Amal',
    ),
  ]
  records[0].stage = 'Contacted'
  records[5].stage = 'Qualified'
  return { records, id: records[0].id }
}
let state = load(key, seed),
  filter = 'All'
const current = () => state.records.find((r) => r.id === state.id)
const persist = () => save(key, state)
const assessment = (r) => review(r, today())
const active = () => state.records.filter((r) => r.stage !== 'Closed')
const due = (r) => assessment(r).due
const style = (t) => (t === 'Overdue' ? 'warn' : t === 'Today' ? '' : 'grey')
const dueNow = (r) => ['Today', 'Overdue'].includes(due(r))
mount(
  'Relay',
  'Vehicle sales & aftercare',
  'Follow-up desk',
  'New enquiry',
  'Prism',
  '<button id="report">Pipeline report</button>',
)
function list() {
  const all = active()
  metrics([
    [all.length, 'Open records'],
    [all.filter((r) => due(r) === 'Overdue').length, 'Overdue', 'warn'],
    [all.filter((r) => due(r) === 'Today').length, 'Due today', 'good'],
    [all.filter((r) => r.owner === 'Unassigned').length, 'Unassigned'],
  ])
  $('filters').innerHTML = ['All', 'Due', 'Aftercare', 'Closed']
    .map((f) => `<button class="${filter === f ? 'active' : ''}">${f}</button>`)
    .join('')
  $('filters')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.onclick = () => {
          filter = b.textContent
          list()
        }),
    )
  const rows = state.records.filter(
    (r) =>
      (filter === 'All' ||
        (filter === 'Due' && dueNow(r)) ||
        (filter === 'Aftercare' && r.route === 'Aftercare') ||
        (filter === 'Closed' && r.stage === 'Closed')) &&
      [r.name, r.id, r.owner, r.note, r.email, r.market]
        .join(' ')
        .toLowerCase()
        .includes($('search').value.toLowerCase()),
  )
  rows.sort(
    (a, b) => Number(a.stage === 'Closed') - Number(b.stage === 'Closed') || a.due.localeCompare(b.due),
  )
  $('list').innerHTML =
    rows
      .map(
        (r) =>
          `<button data-id="${r.id}" class="${r.id === state.id ? 'active' : ''}"><div class="row"><span class="mono">${r.id}</span><span class="pill ${style(due(r))}">${due(r)}</span></div><b>${esc(r.name)}</b><span class="muted">${esc(r.route)} · ${esc(r.owner)}</span></button>`,
      )
      .join('') || '<p class="pad">No matching enquiries</p>'
  $('list')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.onclick = () => {
          if (canLeave()) {
            state.id = b.dataset.id
            render()
          }
        }),
    )
}
$('search').oninput = list
let dirty = false
function canLeave() {
  return !dirty || confirm('Discard your unsaved changes?')
}
function draft(r) {
  const a = assessment(r)
  const body = a.gaps.length
    ? 'Could you confirm the following so we can review your request?\n• ' + a.gaps.join('\n• ')
    : r.route === 'Aftercare'
      ? 'Thank you for sharing order ' +
        r.ref +
        '. We would like to review this with our service team. Could you confirm a convenient time to reach you?'
      : r.route === 'Follow-up'
        ? 'I’m following up on the proposal for ' +
          r.units +
          ' vehicle(s) for ' +
          r.market +
          '. Does the requested timeline of ' +
          r.timeline +
          ' still work for your team?'
        : 'Thank you for your enquiry about ' +
          r.units +
          ' vehicle(s) for ' +
          r.market +
          '. We have noted your target of ' +
          r.timeline +
          '. When would be a good time to discuss your requirements?'
  return (
    'Hello ' +
    r.name +
    ',\n\n' +
    body +
    '\n\nKind regards,\n' +
    (r.owner === 'Unassigned' ? 'Customer team' : r.owner)
  )
}
const keys = ['route', 'stage', 'owner', 'due', 'email', 'units', 'market', 'timeline', 'ref']
function readEditor() {
  const r = { ...current() }
  for (const k of keys) r[k] = $(k).value.trim()
  r.owner = r.owner || 'Unassigned'
  return r
}
function preview() {
  const r = readEditor(),
    a = assessment(r)
  const others = state.records.filter(
    (x) => x.id !== r.id && r.email && r.email.toLowerCase() === x.email.toLowerCase(),
  )
  $('next').textContent = a.action
  $('progress').style.width = a.complete + '%'
  $('percent').textContent = a.complete + '% complete'
  $('duplicate').hidden = !others.length
  $('duplicate').textContent =
    'Same email on ' + others.map((x) => x.id).join(', ') + '. Check the other record first.'
  $('reply').value = draft(r)
  $('reply').disabled = $('copy').disabled = r.route === 'Review' || r.stage === 'Closed'
  if ($('reply').disabled)
    $('reply').value = r.stage === 'Closed' ? 'Record closed.' : 'Confirm a route to generate a draft.'
  $('export').disabled = $('remind').disabled = dirty
  if (r.stage === 'Closed') $('remind').disabled = true
  $('flag').textContent = dirty ? 'Unsaved changes' : 'Saved locally'
}
function render() {
  dirty = false
  persist()
  list()
  const r = current(),
    model = classify(r.note)
  $('detail').innerHTML =
    `<section class="panel block banner"><div class="row"><div><small>${r.id} &nbsp; / &nbsp; ${r.channel.toUpperCase()}</small><h2>${esc(r.name)}</h2></div><span class="pill ${style(due(r))}">${due(r)} · ${r.due}</span></div><p>${esc(r.note)}</p><div class="muted">Suggested route &nbsp; <b>${model.label}</b> &nbsp; · &nbsp; Matched words &nbsp; ${esc(model.terms.join(', ') || 'None')}</div></section>
  <section class="panel block"><div class="row"><h3>Customer brief</h3><span id="flag" class="hint"></span></div>
  <div class="form" id="fields">${select('route', 'Route', routes, r.route)}${select('stage', 'Stage', stages, r.stage)}${field('owner', 'Record owner', r.owner)}
  ${field('due', 'Follow-up date · UAE', r.due, 'date', 'required')}${field('email', 'Contact email', r.email, 'email')}${field('ref', 'Order reference', r.ref)}
  ${field('units', 'Vehicle quantity', r.units, 'number', 'min="1" max="9999"')}${field('market', 'Delivery market', r.market)}${field('timeline', 'Target timeline', r.timeline)}</div>
  <div id="duplicate" class="notice" hidden></div>
  <div class="notice ok"><div class="row"><b id="next"></b><span id="percent"></span></div><div class="bar"><div id="progress"></div></div></div>
  <div class="row"><div class="actions"><button id="remind">Calendar file</button><button id="export">Export brief</button></div><button class="primary" id="save">Save changes</button></div>
  <p id="message" role="status" class="hint">Check extracted details before saving. Qualification and handoff require a complete brief and an owner.</p></section>
  <div class="grid"><section class="panel block"><div class="row"><h3>Reply draft</h3><button id="copy">Copy draft</button></div><textarea aria-label="Reply draft" id="reply" rows="8"></textarea><p class="hint">Edits to the brief refresh this draft. Nothing is sent.</p></section>
  <section class="panel block"><h3>Activity</h3><label>Call or meeting notes<textarea rows="2" id="activity" maxlength="600" placeholder="Record an update…"></textarea></label><button id="log">Log activity</button><div id="events"></div></section></div>`
  $('fields').oninput = () => {
    dirty = true
    preview()
  }
  $('activity').oninput = () => {
    dirty = true
    preview()
  }
  $('save').onclick = () => commit(false)
  $('copy').onclick = () => copy('reply')
  $('log').onclick = () => commit(true)
  $('remind').onclick = () => download(r.id + '.ics', calendar(r), 'text/calendar')
  $('export').onclick = () =>
    download(r.id + '.json', {
      schema: 'relay/v1',
      demo: true,
      record: r,
      assessment: assessment(r),
      suggestion: model,
    })
  $('events').innerHTML = r.events
    .map((e) => `<div class="entry"><span class="mono">${e.date}</span><p>${esc(e.text)}</p></div>`)
    .join('')
  preview()
}
function commit(log) {
  const r = readEditor(),
    old = current(),
    a = assessment(r),
    note = $('activity').value.trim()
  const fail = (s) => {
    $('message').textContent = s
    $('message').className = 'notice'
    toast(s)
  }
  if (log && !note) return fail('Add an activity note first.')
  if (!r.due || !$('due').checkValidity() || !$('email').checkValidity() || !$('units').checkValidity())
    return fail('Check the date, email and vehicle quantity.')
  if (
    ['Qualified', 'Handed over'].includes(r.stage) &&
    (a.gaps.length || r.route === 'Review' || r.owner === 'Unassigned')
  )
    return fail('Confirm the route, fill required details and assign an owner.')
  const changed = keys.filter((k) => r[k] !== old[k])
  if (!changed.length && !note) {
    render()
    toast('No changes')
    return
  }
  const edits = changed.map((k) => k + ' → ' + (r[k] || 'cleared')).join(' · ')
  r.events = [{ date: today(), text: [edits, note].filter(Boolean).join(' / ') }, ...r.events]
  Object.assign(old, r)
  render()
  toast('Record updated')
}
$('new').onclick = () => {
  if (!canLeave()) return
  modal(
    'Capture an enquiry',
    `${field('name', 'Account name')}${select('channel', 'Source', channels, 'Phone')}<label>Call notes or enquiry<textarea rows="6" maxlength="4000" id="note" placeholder="Please quote 3 SUVs. Market: UAE. Within 6 weeks. team@fleet.example"></textarea></label><p class="hint">Use fictional notes only. Review the proposed route and fields after capture.</p><button class="primary" id="create">Analyse notes</button>`,
  )
  $('create').onclick = () => {
    const name = $('name').value.trim(),
      note = $('note').value.trim()
    if (!name || !note) {
      ;(!name ? $('name') : $('note')).focus()
      return
    }
    const id = 'LD-' + (302 + state.records.length)
    state.records.unshift(make(name, note, $('channel').value, id))
    state.id = id
    filter = 'All'
    $('search').value = ''
    $('sheet').close()
    render()
  }
}
$('report').onclick = () => {
  const rows = state.records
  const bars = (choices) =>
    choices
      .map(
        ([name, n]) =>
          `<div><div class="row"><span>${esc(name)}</span><b>${n}</b></div><div class="bar"><div style="width:${(n * 100) / rows.length}%"></div></div></div>`,
      )
      .join('')
  modal(
    'Pipeline report',
    `<p class="muted">${rows.length} saved enquiries · ${today()} · UAE</p><h3>Stage distribution</h3>${bars(stages.map((s) => [s, rows.filter((x) => x.stage === s).length]))}<h3>Lead sources</h3>${bars(channels.map((c) => [c, rows.filter((x) => x.channel === c).length]))}<h3>Due and overdue by owner</h3>${bars([...new Set(active().map((x) => x.owner))].map((o) => [o, active().filter((x) => x.owner === o && dueNow(x)).length])) || 'No active records'}<button id="pipeline">Export saved pipeline</button>`,
  )
  $('pipeline').onclick = () =>
    download('relay-pipeline.json', {
      schema: 'relay/v1',
      demo: true,
      asOf: today(),
      records: rows.map((r) => ({ ...r, assessment: assessment(r) })),
    })
}
$('help').onclick = () =>
  modal(
    'Try Relay',
    '<p>Open Northline and add a target timeline. Set a follow-up date, save, then download the calendar reminder. Compare Bay Services to see how aftercare uses the order reference. Log the next call and inspect the pipeline report.</p><p>A small TF-IDF classifier compares English notes with illustrative examples. Rules suggest fields, including “Market: UAE.” and “within 6 weeks”. Correct all suggestions manually. Records stay in this browser. Use one tab and fictional data only.</p>',
  )
$('reset').onclick = () => {
  if (confirm('Replace all local Relay data with the samples?')) {
    state = seed()
    filter = 'All'
    $('search').value = ''
    render()
  }
}
render()
