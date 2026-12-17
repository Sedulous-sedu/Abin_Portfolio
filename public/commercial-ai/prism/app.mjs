import { stock, suggest, quote, parseLines, hold, inventoryCSV } from '../engine.mjs'
import {
  $,
  esc,
  money,
  save,
  load,
  mount,
  metrics,
  field,
  modal,
  download,
  copy,
  toast,
} from '../ui.mjs'

const key = 'prism-desk-v1'
function seed() {
  const cases = [
    ['Atlas Fleet', 'Please quote 3 x GL-104, 4 x GL-211 and 4 x KT-010. Delivery to Dubai.'],
    ['Meridian Transport', 'Please send a quotation for GL-212 x 6 and 6 x SE-032.'],
    ['Oasis Mobility', 'Need GL-320 and 2 x KT-010 for our workshop.'],
    ['Summit Auto', 'Can you price 2 x GL-104, 1 x GL-104 and 3 x SE-032?'],
    ['Coastal Workshop', 'Please quote 3 x ZZ-101 (front right door glass), 2 x GL-211.'],
  ].map(([name, note], i) => ({ name, note, id: 'RFQ-' + (1048 - i), lines: parseLines(note) }))
  return { cases, inv: structuredClone(stock), id: cases[0].id }
}
let state = load(key, seed),
  filter = 'All'
const current = () => state.cases.find((x) => x.id === state.id)
const persist = () => save(key, state)
const inspect = (r) => quote(r.lines, r.held ? r.snapshot : state.inv)
function status(r) {
  const q = inspect(r)
  return r.held ? 'Reserved' : q.issues.length ? 'Clarify' : q.short ? 'Shortage' : 'Ready'
}
mount(
  'Prism',
  'Glass & parts sales',
  'Quotation desk',
  'New RFQ',
  'Relay',
  '<button id="inventory">Inventory</button>',
)
function list() {
  const all = state.cases
  metrics([
    [all.length, 'Requests'],
    [all.filter((r) => status(r) === 'Ready').length, 'Ready to quote', 'good'],
    [all.filter((r) => ['Clarify', 'Shortage'].includes(status(r))).length, 'Need attention', 'warn'],
    [all.filter((r) => r.held).length, 'Reserved'],
  ])
  $('filters').innerHTML = ['All', 'Ready', 'Blocked', 'Reserved']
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
  const rows = all.filter(
    (r) =>
      (filter === 'All' ||
        filter === status(r) ||
        (filter === 'Blocked' && ['Shortage', 'Clarify'].includes(status(r)))) &&
      [r.name, r.id, r.note, ...r.lines.map((l) => l.sku)]
        .join(' ')
        .toLowerCase()
        .includes($('search').value.toLowerCase()),
  )
  $('list').innerHTML =
    rows
      .map(
        (r) =>
          `<button data-id="${r.id}" class="${r.id === state.id ? 'active' : ''}"><div class="row"><span class="mono">${r.id}</span><span class="pill ${['Shortage', 'Clarify'].includes(status(r)) ? 'warn' : ''}">${status(r)}</span></div><b>${esc(r.name)}</b><span class="muted">${r.lines.length} line${r.lines.length === 1 ? '' : 's'} · ${inspect(r).issues.length ? 'Awaiting details' : inspect(r).short ? inspect(r).short + ' units short' : money(inspect(r).total)}</span></button>`,
      )
      .join('') || '<p class="pad">No matching requests</p>'
  $('list')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.onclick = () => {
          state.id = b.dataset.id
          render()
        }),
    )
}
$('search').oninput = list
function render() {
  persist()
  list()
  const r = current(),
    locked = r.held ? 'disabled' : ''
  $('detail').innerHTML =
    `<div class="panel block banner"><div class="row"><div><small>${r.id} &nbsp; / &nbsp; ${status(r).toUpperCase()}</small><h2>${esc(r.name)}</h2><p class="muted no-print">${esc(r.note)}</p><p class="print-only">Illustrative estimate · Fictional catalogue · No commercial commitment</p></div><svg viewBox="0 0 145 84" width="125" aria-hidden="true">${[27, 14, 1].map((dy, i) => `<path transform="translate(0,${dy})" fill="#60e9cb" fill-opacity="${0.15 + i * 0.1}" stroke="#8ef5df" d="M5 33 71 3 140 22 75 54Z"/>`).join('')}</svg></div></div>
  <section class="grid no-print"><div class="panel block"><div class="row"><h3>Requested items</h3><button id="add" ${locked}>＋ Add line</button></div>
  <div class="stack"><div class="line hint"><span>Part reference</span><span>Quantity</span></div>
  ${r.lines.map((l, i) => `<div class="line"><select aria-label="Part ${i + 1}" data-line="${i}" ${locked}><option value="">Select a part</option>${l.sku && !state.inv.some((s) => s.sku === l.sku) ? `<option selected value="${esc(l.sku)}">${esc(l.sku)} · Unknown</option>` : ''}${state.inv.map((s) => `<option value="${s.sku}" ${l.sku === s.sku ? 'selected' : ''}>${s.sku} · ${esc(s.name)}</option>`).join('')}</select><input aria-label="Quantity ${i + 1}" data-qty="${i}" type="number" min="1" max="99999" step="1" value="${esc(l.qty)}" ${locked}><button data-remove="${i}" aria-label="Remove line ${i + 1}" ${locked || r.lines.length === 1 ? 'disabled' : ''}>×</button></div>`).join('')}</div>
  <p class="hint">Check every line against the original. Duplicate references share one stock balance.</p><div id="matches" class="stack"></div></div>
  <div class="panel block" id="availability"></div></section>
  <section class="panel block"><div class="row"><h3>Quotation review</h3><span class="hint">Sample AED prices · Excludes tax and freight</span></div><div id="summary" class="stack"></div></section>
  <section class="panel block no-print"><div class="row"><h3>Reply draft</h3><button id="copy">Copy draft</button></div><textarea rows="5" id="reply" aria-label="Reply draft"></textarea><p class="hint">Review before use. Changes to items regenerate this draft. No email is sent.</p></section>`
  $('copy').onclick = () => copy('reply')
  $('add').onclick = () => {
    r.lines.push({ sku: '', qty: '' })
    render()
  }
  document.querySelectorAll('[data-line]').forEach(
    (el) =>
      (el.onchange = () => {
        r.lines[el.dataset.line].sku = el.value
        update()
      }),
  )
  document.querySelectorAll('[data-qty]').forEach(
    (el) =>
      (el.oninput = () => {
        r.lines[el.dataset.qty].qty = el.value
        update()
      }),
  )
  document.querySelectorAll('[data-remove]').forEach(
    (el) =>
      (el.onclick = () => {
        r.lines.splice(+el.dataset.remove, 1)
        render()
      }),
  )
  update()
}
function update() {
  persist()
  list()
  const r = current(),
    q = inspect(r)
  document.querySelector('.banner small').textContent = r.id + ' / ' + status(r).toUpperCase()
  const unknown = r.lines.findIndex((l) => !state.inv.some((s) => s.sku === l.sku))
  const candidates = unknown < 0 ? [] : suggest(r.note, state.inv)
  $('matches').innerHTML = candidates.length
    ? `<small>CATALOGUE MATCHES · LINE ${unknown + 1}</small><p class="hint">Based on wording only. Select after confirming the part.</p>` +
      candidates.map((x) => `<button data-sku="${x.sku}">${x.sku} · ${esc(x.name)}</button>`).join('')
    : ''
  $('matches')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.onclick = () => {
          r.lines[unknown].sku = b.dataset.sku
          render()
        }),
    )
  $('availability').innerHTML =
    `<h3>${r.held ? 'Stock at reservation' : 'Stock coverage'}</h3>` +
    q.rows
      .map(
        (x) =>
          `<div class="${x.short ? 'warn' : ''}"><div class="row"><span class="mono">${x.sku}</span><span class="muted">${x.available} free · ${x.short ? x.short + ' short' : 'Covered'}</span></div><div class="bar"><div style="width:${Math.min(100, (100 * x.available) / x.qty)}%"></div></div></div>`,
      )
      .join('') +
    `<p class="hint">Available = on hand − held. ${r.held ? 'These items are held locally.' : 'A draft does not reserve stock.'}</p>`
  const problems = [
    ...q.issues,
    ...q.rows.filter((x) => x.short).map((x) => x.sku + ' needs ' + x.short + ' more units'),
  ]
  $('summary').innerHTML =
    `<div class="notice ${q.ready ? 'ok' : ''}">${esc(problems.join(' · ') || (r.held ? 'Reserved in this browser. Release to edit.' : 'All requested units are available. Check the details before reserving.'))}</div>
  ${q.rows.length ? `<div class="scroll"><table><thead><tr><th>Product</th><th>Units</th><th>Unit price</th><th>Subtotal</th></tr></thead><tbody>${q.rows.map((x) => `<tr><td>${x.sku} · ${esc(x.name)}</td><td>${x.qty}</td><td>${money(x.price)}</td><td>${money(x.amount)}</td></tr>`).join('')}</tbody></table></div>` : ''}
  <div class="row"><div><div class="hint">${q.ready ? 'Draft total' : 'Quote on hold'}</div><div class="price">${q.ready ? money(q.total) : '—'}</div></div><div class="actions"><button id="json">Export JSON</button><button id="print" ${q.ready ? '' : 'disabled'}>Print / PDF</button><button id="reserve" class="primary" ${q.ready ? '' : 'disabled'}>${r.held ? 'Release stock' : 'Reserve stock'}</button></div></div>`
  $('json').onclick = () =>
    download(r.id + '.json', {
      schema: 'prism/v1',
      demo: true,
      id: r.id,
      customer: r.name,
      lines: r.lines,
      status: status(r),
      currency: 'AED',
      review: q,
      quoteFils: q.ready ? q.total : null,
    })
  $('print').onclick = () => window.print()
  $('reserve').onclick = () => {
    const before = state.inv
    try {
      state.inv = hold(r.lines, before, !!r.held)
    } catch (e) {
      toast(e.message)
      return
    }
    r.held = !r.held
    r.snapshot = r.held ? before : null
    render()
    toast(r.held ? 'Stock reserved locally' : 'Stock released')
  }
  $('reply').value =
    'Hello ' +
    r.name +
    ',\n\n' +
    (q.issues.length
      ? 'Could you please confirm the following details for your quotation?\n• ' + q.issues.join('\n• ')
      : q.short
        ? 'We are checking availability for ' +
          q.rows
            .filter((x) => x.short)
            .map((x) => x.sku)
            .join(', ') +
          '. Would you consider a partial delivery if required?'
        : `Our preliminary estimate for ${q.rows.map((x) => x.qty + ' × ' + x.sku).join(', ')} is ${money(q.total)}, excluding freight and taxes. Please confirm the delivery address so we can review the final terms.`) +
    '\n\nSales team · Demonstration only'
}
$('new').onclick = () => {
  modal(
    'New request for quotation',
    `${field('name', 'Customer')}<label>Enquiry<textarea id="note" rows="5" maxlength="4000" placeholder="Please quote 2 x GL-104, KT-010 x 3"></textarea></label><p class="muted">Separate items with commas or new lines. Confirm all detected references and quantities. Use fictional data only.</p><button class="primary" id="create">Extract items and review</button>`,
  )
  $('create').onclick = () => {
    const name = $('name').value.trim(),
      note = $('note').value.trim()
    if (!name || !note) {
      ;(!name ? $('name') : $('note')).focus()
      return
    }
    const id = 'RFQ-' + (1044 + state.cases.length)
    state.cases.unshift({ name, note, id, lines: parseLines(note) })
    state.id = id
    filter = 'All'
    $('search').value = ''
    $('sheet').close()
    render()
  }
}
$('inventory').onclick = () => {
  modal(
    'Inventory snapshot',
    `<div class="scroll"><table><tr><th>SKU</th><th>Product</th><th>On hand</th><th>Held</th><th>Free</th></tr>${state.inv.map((s) => `<tr><td>${s.sku}</td><td>${esc(s.name)}</td><td>${s.onHand}</td><td>${s.held}</td><td>${s.onHand - s.held}</td></tr>`).join('')}</table></div><button id="sample">Download current CSV</button><label>Replace inventory from CSV<input id="csv" type="file" accept=".csv"></label><p class="hint" id="feedback">Use the downloaded format. No embedded commas or quotes. Release demo reservations before replacing inventory.</p>`,
  )
  $('sample').onclick = () =>
    download(
      'inventory.csv',
      [
        'sku,name,onHand,held,priceAED',
        ...state.inv.map((s) => [s.sku, s.name, s.onHand, s.held, (s.price / 100).toFixed(2)].join(',')),
      ].join('\n'),
      'text/csv',
    )
  $('csv').onchange = async () => {
    const f = $('csv').files[0]
    if (!f) return
    try {
      if (f.size > 100000 || state.cases.some((x) => x.held))
        throw Error('Release all reservations and use a CSV under 100 KB.')
      const inv = inventoryCSV(await f.text())
      if (confirm('Replace inventory with ' + inv.length + ' rows and recalculate all requests?')) {
        state.inv = inv
        $('sheet').close()
        render()
      }
    } catch (e) {
      $('feedback').textContent = e.message
    }
  }
}
$('help').onclick = () =>
  modal(
    'Try Prism',
    '<p>Reserve the Atlas request. Open Inventory to see the holds. Select Meridian and lower its quantity to two, then inspect the new estimate. For Oasis, fill the missing quantity to unlock the quotation.</p><p>Try Coastal Workshop to review ranked catalogue matches. Prism uses explicit part codes and numeric rules. Check for omitted items. All records and prices are fictional. Reservations are local to one browser tab’s workflow. No supplier or ERP is contacted.</p>',
  )
$('reset').onclick = () => {
  if (confirm('Replace all local Prism data with the samples?')) {
    state = seed()
    filter = 'All'
    $('search').value = ''
    render()
  }
}
render()
