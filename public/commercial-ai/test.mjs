import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  quote,
  hold,
  stock,
  parseLines,
  inventoryCSV,
  classify,
  extract,
  review,
  calendar,
} from './engine.mjs'
const lines = parseLines('3 x GL-104, GL-211 x 4 and 4 x KT-010')
const a = {
  name: 'Alpha',
  route: 'New enquiry',
  units: '3',
  email: 'a@b.example',
  timeline: '2 weeks',
  market: 'UAE',
  due: '2026-01-01',
}
test('Multi-line quotation in integer fils', () => assert.equal(quote(lines, stock).total, 972000))
test('Repeated references share the same stock pool', () =>
  assert.equal(quote(parseLines('2 x GL-212, 1 x GL-212'), stock).short, 1))
test('Unrecognised codes require review', () =>
  assert.equal(quote(parseLines('3 x YY-654'), stock).ready, false))
test('No silent default quantity', () => assert.equal(parseLines('GL-104')[0].qty, ''))
test('No silently inferred reference', () => assert.equal(parseLines('glass please')[0].sku, ''))
test('Ambiguous quantity is blocked', () => assert.equal(parseLines('3 x GL-104 x 4')[0].qty, ''))
test('Partial stock blocks whole reservation', () =>
  assert.throws(() => hold(parseLines('1 x GL-104, 12 x GL-212'), stock)))
test('No negative, fractional or zero quantities', () => {
  for (const qty of [-1, 0, 0.5, '', Infinity])
    assert.equal(quote([{ sku: 'GL-104', qty }], stock).ready, false)
})
test('Release restores inventory without mutating input', () => {
  const next = hold(lines, stock)
  assert.equal(next[0].held, 6)
  assert.equal(stock[0].held, 3)
  assert.deepEqual(hold(lines, next, true), stock)
})
test('Existing holds reduce subsequent availability', () =>
  assert.equal(quote(lines, hold(lines, stock)).short, 2))
const head = 'sku,name,onHand,held,priceAED\n'
test('CSV decimals map to fils', () =>
  assert.equal(inventoryCSV(head + 'AA-102,Window,9,2,1.12')[0].price, 112))
test('Reject impossible, duplicate and formula rows', () => {
  for (const data of ['AA-102,X,1,2,1', 'AA-102,=1,1,0,1', 'AA-101,X,1,0,1\nAA-101,X,1,0,1'])
    assert.throws(() => inventoryCSV(head + data))
})
for (const [s, expected] of [
  ['Warranty repair for our window', 'Aftercare'],
  ['We need a quotation for new SUVs', 'New enquiry'],
  ['following up on our previous proposal', 'Follow-up'],
  ['Help me please XYZ', 'Review'],
  ['', 'Review'],
])
  test('Route ' + s, () => assert.equal(classify(s).label, expected))
test('Extract buyer fields', () =>
  assert.deepEqual(extract('Please quote 3 SUVs. Market: UAE. Within 2 weeks. a@b.example'), {
    route: 'New enquiry',
    units: '3',
    email: a.email,
    market: 'UAE',
    timeline: '2 weeks',
    ref: '',
  }))
test('Service record needs reference instead of sales fields', () =>
  assert.deepEqual(review({ route: 'Aftercare', email: a.email }, a.due).gaps, ['order reference']))
test('Service reference', () => assert.equal(extract('order SO-224').ref, 'SO-224'))
test('Qualification checks', () => assert.equal(review(a, a.due).complete, 100))
test('Due date boundaries', () =>
  assert.deepEqual(
    ['2025-12-31', a.due, '2026-01-02'].map((d) => review(a, d).due),
    ['Upcoming', 'Today', 'Overdue'],
  ))
test('Closed leads are excluded from overdue', () =>
  assert.equal(review({ ...a, stage: 'Closed' }, '2026-01-05').due, 'Closed'))
test('Calendar escapes newlines in titles', () =>
  assert.doesNotMatch(calendar({ ...a, name: 'Alpha\r\nATTENDEE:bad' }), /\nATTENDEE/))
import { suggest } from './engine.mjs'
test('Left and right are distinguished in suggestions', () =>
  assert.equal(suggest('front right door glass', stock)[0].sku, 'GL-212'))
test('No unrelated recommendations', () => assert.equal(suggest('no match', stock).length, 0))
test('Synonyms work without auto-selecting a reference', () => {
  assert.equal(suggest('windshield', stock)[0].sku, 'GL-104')
  assert.equal(parseLines('windshield')[0].sku, '')
})
