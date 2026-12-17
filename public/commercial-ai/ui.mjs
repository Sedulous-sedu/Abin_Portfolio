export const $ = (id) => document.getElementById(id)
export const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export const money = (n) =>
  'AED ' + (n / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const field = (key, title, value = '', type = 'text', attrs = '') =>
  `<label>${title}<input id="${key}" type="${type}" value="${esc(value)}" maxlength="90" ${attrs}></label>`
export const select = (key, title, values, v) =>
  `<label>${title}<select id="${key}">${values.map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`
export function load(key, defaults) {
  try {
    return JSON.parse(localStorage.getItem(key)) || defaults()
  } catch {
    return defaults()
  }
}
export function save(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    toast('Storage unavailable. Changes only last in this tab.')
  }
}
let timer
export function toast(s) {
  $('toast').textContent = s
  $('toast').hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => ($('toast').hidden = true), 3500)
}
export function download(name, data, type = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type }),
  )
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export async function copy(id) {
  try {
    await navigator.clipboard.writeText($(id).value)
    toast('Draft copied')
  } catch {
    $(id).select()
    toast('Select Copy to save the highlighted draft')
  }
}
export function metrics(items) {
  $('metrics').innerHTML = items
    .map(
      ([n, label, style]) =>
        `<div class="${style || ''}"><strong>${esc(n)}</strong><span>${esc(label)}</span></div>`,
    )
    .join('')
}
export function modal(title, html) {
  $('sheet').innerHTML =
    `<div class="row"><h2>${esc(title)}</h2><button id="close" aria-label="Close">×</button></div>${html}`
  $('close').onclick = () => $('sheet').close()
  $('sheet').showModal()
}
export function mount(name, subtitle, heading, action, other, extra) {
  document.title = name + ' · ' + heading
  document.body.innerHTML = `<header><div class="wrap row"><div class="brand"><svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><path fill="currentColor" d="M1 23 15 2h8L9 23zm8 8L28 2h5L14 31zm11 0 8-12 5 12z"/></svg>${name}<span>${subtitle}</span></div><nav><a href="../${other.toLowerCase()}/">Open ${other} ↗</a><button id="help">Guide</button></nav></div></header>
  <main class="wrap"><div class="row hero"><div><small>INDEPENDENT DEMO &nbsp; / &nbsp; SYNTHETIC DATA</small><h1>${heading}</h1></div><div class="actions">${extra}<button class="primary" id="new">＋ ${action}</button></div></div>
  <div id="metrics"></div><div class="layout"><aside class="panel"><div class="pad"><input type="search" id="search" aria-label="Search records" placeholder="Search records…"><div id="filters"></div></div><div id="list"></div></aside><article id="detail"></article></div></main>
  <footer class="wrap row"><span>Built by Abin Raj Devarajan · Local browser storage · Fictional records only</span><button id="reset">Reset demo</button></footer><dialog id="sheet"></dialog><div id="toast" hidden role="status"></div>`
}
