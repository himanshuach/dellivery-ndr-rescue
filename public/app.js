const $ = (id) => document.getElementById(id)
const form = document.querySelector('form')
const chat = location.pathname === '/chat'
const labels = {
  CUSTOMER_NOT_REACHABLE: 'Unreachable',
  ADDRESS_ISSUE: 'Address issue',
  CUSTOMER_REFUSED: 'Refused',
  COD_NOT_READY: 'COD not ready',
  FUTURE_DELIVERY_REQUESTED: 'Later delivery',
}
const langs = { hi: 'हिन्दी', ta: 'தமிழ்', en: 'English', hinglish: 'Hinglish' }
const escape = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (k) => '&#' + k.charCodeAt(0) + ';')
const badge = (s) =>
  '<span class="badge ' + s.split(' ')[0] + '">' + escape(s) + '</span>'
const time = (t) =>
  new Date(t).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  })
let id = location.hash.slice(1),
  rows = [],
  current,
  history = false,
  stamp = '',
  page = 80
const endpoint = () => '/api/' + (chat ? 'chat' : 'desk') + '/' + id
async function api(path, data) {
  const r = await fetch(
    path,
    data
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }
      : {},
  )
  if (!r.ok)
    throw Error(
      r.status === 422
        ? 'Financial offers are blocked.'
        : r.status === 404
          ? 'Conversation unavailable.'
          : 'Could not connect. Please retry.',
    )
  return r.json()
}
function metrics() {
  const closed = rows.filter((r) =>
    ['Rescued', 'Returned', 'Closed'].includes(r.state),
  )
  const durations = closed
    .map((r) => r.finished - r.created)
    .sort((a, b) => a - b)
  const n = durations.length
  const mins = n
    ? Math.round(
        (durations[Math.floor(n / 2)] + durations[Math.floor((n - 1) / 2)]) /
          120000,
      )
    : 0
  const saved = closed.filter((r) => r.state === 'Rescued').length
  const contacted = rows.filter((r) => r.contacted).length
  const data = [
    [
      'Contacted',
      contacted.toLocaleString('en-IN'),
      'Shipment chats',
      'M4 5h16v12H9l-5 4z M8 10h8 M8 13h5',
    ],
    [
      'Resolved',
      n,
      'Closed conversations',
      'M5 12l4 4L20 5M20 12a8 8 0 1 1-8-8',
    ],
    [
      'Rescued',
      contacted ? ((100 * saved) / contacted).toFixed(2) + '%' : '—',
      saved + ' accepted actions',
      'M12 3l8 3v6q0 6-8 9-8-3-8-9V6z M9 12l2 2 4-4',
    ],
    [
      'Median resolution',
      n ? (mins ? mins + ' min' : '<1 min') : '—',
      'From first contact',
      'M12 4a8 8 0 1 0 .01 0M12 8v5l3 1',
    ],
  ]
  $('metrics').innerHTML = data
    .map(
      ([label, value, hint, d]) =>
        '<div><svg viewBox="0 0 24 24"><path d="' +
        d +
        '"/></svg>' +
        label +
        '<strong>' +
        value +
        '</strong><small>' +
        hint +
        '</small></div>',
    )
    .join('')
}
function list() {
  const filtered = rows.filter(
    (r) =>
      (!$('status').value || r.state === $('status').value) &&
      (!$('reason').value || r.reason === $('reason').value) &&
      [r.awb, r.brand, r.city]
        .join(' ')
        .toLowerCase()
        .includes($('query').value.toLowerCase().trim()),
  )
  $('count').textContent = filtered.length
  if (!filtered.some((r) => r.id === id)) id = filtered[0]?.id || ''
  $('queue').innerHTML =
    filtered
      .slice(0, page)
      .map(
        (r) =>
          '<button data-id="' +
          r.id +
          '" class="row ' +
          (id === r.id ? 'selected' : '') +
          '"><div><b>' +
          escape(r.brand) +
          '</b>' +
          badge(r.state) +
          '</div><div>' +
          escape(r.awb) +
          ' · ' +
          escape(r.city) +
          '</div><div>' +
          labels[r.reason] +
          '<small>' +
          time(r.updated) +
          '</small></div></button>',
      )
      .join('') +
      (page < filtered.length
        ? '<button id="more">Show more ↓</button>'
        : '') || '<p>No matching shipments</p>'
  if (!id) {
    $('details').textContent = 'No shipment selected'
    $('messages').innerHTML = ''
    $('notice').textContent = ''
    form.hidden = true
    $('open').hidden = true
    stamp = ''
  }
}
function draw(c) {
  const key = [id, c.events.length, c.state, history].join('/')
  if (key === stamp) return
  stamp = key
  const human = c.state === 'Human'
  const active = ['Waiting', 'Confirming', 'Human'].includes(c.state)
  if (chat) {
    $('details').innerHTML =
      '<b class="avatar">D</b><div><h2>Dellivery</h2>' +
      escape(c.brand) +
      ' · Delivery support</div>'
  } else {
    $('details').innerHTML =
      '<div><h2>' +
      escape(c.awb) +
      ' ' +
      badge(c.state) +
      '</h2>' +
      [
        escape(c.brand),
        escape(c.city),
        '₹' + escape(c.amount) + ' COD',
        langs[c.lang],
        labels[c.reason],
      ].join(' &nbsp;·&nbsp; ') +
      '</div>' +
      (active
        ? '<button class="primary" id="take">' +
          (human ? 'Resume automation' : 'Take over') +
          '</button>'
        : '')
    $('open').hidden = false
    $('open').href = '/chat#' + id
    if ($('take')) $('take').onclick = () => act(human ? 'release' : 'take')
  }
  const box = $('messages')
  box.classList.toggle('timeline', history)
  const events = history
    ? [
        ...(c.attempt
          ? [
              {
                role: 'system',
                text: 'Failed delivery · ' + labels[c.reason],
                at: c.attempt,
              },
            ]
          : []),
        ...c.events,
      ]
    : c.events.filter((e) => e.role !== 'system')
  box.innerHTML = events
    .map((e) => {
      const mine = chat ? e.role === 'customer' : e.role !== 'customer'
      const name = {
        agent: 'Dellivery',
        customer: 'Customer',
        ops: 'Desk',
        system: 'System',
      }[e.role]
      return (
        '<div class="bubble ' +
        (mine ? 'mine' : '') +
        '"><b>' +
        name +
        '</b>' +
        escape(e.text) +
        '<small>' +
        (history
          ? new Date(e.at).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              timeZone: 'Asia/Kolkata',
            }) + ' · '
          : '') +
        time(e.at) +
        (mine && !history ? ' ✓✓' : '') +
        '</small></div>'
      )
    })
    .join('')
  box.scrollTop = box.scrollHeight
  form.hidden = history || !(chat ? c.state !== 'Opted out' : human)
  $('notice').textContent = history
    ? 'All events shown in IST'
    : form.hidden
      ? active
        ? 'Automation active · Take over to reply manually'
        : 'Conversation ' + c.state.toLowerCase()
      : ''
}
async function detail() {
  if (!id) return
  const target = id
  const c = await api(endpoint())
  if (id !== target) return
  if (current !== id) $('text').value = ''
  current = id
  draw(c)
}
function error(e) {
  $('error').textContent = e.message
}
async function refresh() {
  try {
    if (!chat) {
      const data = await api('/api/list')
      $('sync').textContent =
        data.sync === 'Demo' ? 'Demo workspace' : 'TMS · ' + data.sync
      rows = data.rows.sort((a, b) => b.updated - a.updated)
      metrics()
      list()
    }
    await detail()
  } catch (e) {
    error(e)
  }
}
async function act(op, data = {}) {
  const target = id
  $('error').textContent = ''
  form.querySelector('button').disabled = true
  try {
    await api(endpoint() + '/' + op, data)
    if (id === target) $('text').value = ''
    await refresh()
  } catch (e) {
    error(e)
  } finally {
    form.querySelector('button').disabled = false
  }
}
form.onsubmit = (e) => {
  e.preventDefault()
  if (current === id && $('text').value.trim())
    act(chat ? 'messages' : 'reply', { text: $('text').value })
}
if (chat) document.body.className = 'chat'
else {
  $('date').textContent = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  })
  for (const s of [
    'Waiting',
    'Confirming',
    'Human',
    'Syncing',
    'Rescued',
    'Returned',
    'Opted out',
    'Closed',
  ])
    $('status').add(new Option(s, s))
  for (const [key, label] of Object.entries(labels))
    $('reason').add(new Option(label, key))
  function filter() {
    page = 80
    list()
    detail().catch(error)
  }
  for (const field of ['status', 'reason', 'query']) $(field).oninput = filter
  $('reset').onclick = () => {
    $('status').value = $('reason').value = $('query').value = ''
    filter()
  }
  $('queue').onclick = (e) => {
    if (e.target.id === 'more') {
      page += 80
      list()
      return
    }
    const target = e.target.closest('[data-id]')
    if (target) {
      id = target.dataset.id
      list()
      detail().catch(error)
    }
  }
  for (const tab of ['history', 'thread'])
    $(tab).onclick = () => {
      history = tab === 'history'
      $('thread').classList.toggle('active', !history)
      $('history').classList.toggle('active', history)
      detail().catch(error)
    }
}
refresh()
setInterval(refresh, chat ? 2000 : 4000)
