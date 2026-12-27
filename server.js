import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import {
  randomUUID,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from 'node:crypto'
import { client, digest } from './tms.js'
import { event, start, receive, flush, silence, ist } from './agent.js'

process.umask(0o077)
const env = process.env
const path = env.DB_PATH || 'rescue.db'
const db = new DatabaseSync(path)
db.exec(
  'PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS cases(id TEXT PRIMARY KEY, data BLOB)',
)
if (!env.DATA_KEY && !existsSync(path + '.key'))
  writeFileSync(path + '.key', randomBytes(32))
const secret = env.DATA_KEY
  ? Buffer.from(digest(env.DATA_KEY), 'hex')
  : readFileSync(path + '.key')
const cases = new Map(),
  index = new Map(),
  blocked = new Set(),
  locks = new Map()
const desk = env.TMS_API_KEY || 'demo'
const tenant = digest(desk)
const keyOf = (c) => c.tenant + '/' + c.awb
function remember(c) {
  cases.set(c.id, c)
  index.set(keyOf(c), c)
  if (c.state === 'Opted out') blocked.add(c.contact)
}
for (const row of db.prepare('SELECT data FROM cases').iterate()) {
  const b = Buffer.from(row.data)
  const decipher = createDecipheriv('aes-256-gcm', secret, b.subarray(0, 12))
  decipher.setAuthTag(b.subarray(12, 28))
  remember(
    JSON.parse(
      Buffer.concat([decipher.update(b.subarray(28)), decipher.final()]),
    ),
  )
}
const put = db.prepare('INSERT OR REPLACE INTO cases VALUES (?,?)')
function save(c) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', secret, iv)
  const bytes = Buffer.concat([
    cipher.update(JSON.stringify(c)),
    cipher.final(),
  ])
  put.run(c.id, Buffer.concat([iv, cipher.getAuthTag(), bytes]))
  remember(c)
}
function io(c) {
  return {
    save,
    ...(c.key === 'demo'
      ? { check: async (pin) => pin !== '999999', write: async () => {} }
      : client(c.key)),
  }
}
function add(e, key) {
  const c = start(e, digest(key))
  const existing = index.get(keyOf(c))
  if (existing && existing.ndr === c.ndr) return existing
  const item = blocked.has(c.contact) ? start(e, c.tenant, true) : c
  Object.assign(item, { id: randomUUID(), key })
  save(item)
  return item
}
async function serial(c, fn) {
  const job = (locks.get(c.id) || Promise.resolve()).catch(() => {}).then(fn)
  locks.set(c.id, job)
  try {
    return await job
  } finally {
    if (locks.get(c.id) === job) locks.delete(c.id)
  }
}
const active = (c) => ['Waiting', 'Confirming', 'Human'].includes(c.state)
function suppress(c) {
  if (blocked.has(c.contact) && active(c)) {
    c.state = 'Opted out'
    event(c, 'system', 'Suppressed by contact opt-out')
    save(c)
  }
}
const delay = Number(env.REMINDER_MINUTES || 30) * 60000
setInterval(() => {
  for (const c of cases.values()) {
    if (locks.has(c.id)) continue
    suppress(c)
    if (c.write && (c.write.retry ?? 0) <= Date.now())
      serial(c, () => flush(c, io(c))).catch(() => {})
    else if (
      c.state === 'Waiting' &&
      !c.replied &&
      Date.now() - c.updated >= delay
    ) {
      silence(c, delay)
      save(c)
    }
  }
}, 5000)
let sync = 'Demo'
async function poll() {
  sync = 'Syncing'
  try {
    for await (const page of client(desk).pages())
      for (const e of page) add(e, desk)
    sync = 'Connected'
  } catch {
    sync = 'Retrying'
  }
  setTimeout(poll, Number(env.POLL_MINUTES || 5) * 60000)
}
async function seed() {
  const reasons = [
    'CUSTOMER_NOT_REACHABLE',
    'ADDRESS_ISSUE',
    'COD_NOT_READY',
    'CUSTOMER_REFUSED',
    'FUTURE_DELIVERY_REQUESTED',
  ]
  const day = [1, 2].find((i) => new Date(ist(i)).getUTCDay() !== 0)
  for (let i = 0; i < 24; i++) {
    const c = add(
      {
        awb: 'DLV' + (843501022 + i),
        ndr_id: 'demo' + i,
        brand: ['Wakefit', 'boAt', 'Plum', 'Mamaearth', 'Bewakoof', 'Noise'][
          i % 6
        ],
        reason_code: reasons[i % 5],
        customer: {
          preferred_language: ['en', 'hinglish', 'en', 'hi', 'ta'][i % 5],
        },
        address: {
          city: ['Mumbai', 'Delhi', 'Pune', 'Lucknow', 'Chennai'][i % 5],
        },
        cod_amount: [749, 1099, 599, 449][i % 4],
        attempted_at: new Date(Date.now() - 3600000).toISOString(),
      },
      desk,
    )
    if (c.events.length !== 2) continue
    if (i === 0 || i === 5 || i === 10 || i === 15)
      await receive(c, ist(day) + ' morning', io(c))
    if (i === 2 || i === 7 || i === 12)
      await receive(c, 'Can I pay online?', io(c))
    if ([2, 5, 7, 10, 15].includes(i)) await receive(c, 'Yes', io(c))
    if (i === 3 || i === 11) await receive(c, 'human please', io(c))
    if (i === 8) {
      await receive(c, 'cancel', io(c))
      await receive(c, 'yes', io(c))
    }
    const age = (i + 1) * 60000
    c.created -= age
    if (!c.finished) c.updated -= age
    c.events.forEach((e, j) => (e.at = c.created + (j * age) / c.events.length))
    save(c)
  }
}
if (desk === 'demo') {
  if (![...cases.values()].some((c) => c.tenant === tenant)) await seed()
} else poll()
const replies = (c, from = 0) =>
  c.events
    .slice(from)
    .filter((e) => e.role === 'agent')
    .map(({ text }) => ({ text }))
function requireThat(ok, status = 400) {
  if (!ok) throw Object.assign(Error(), { status })
}
const files = {
  '/': 'index.html',
  '/chat': 'index.html',
  '/app.js': 'app.js',
  '/style.css': 'style.css',
}
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local')
  const p = url.pathname
  const post = req.method === 'POST'
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  )
  res.setHeader('Content-Type', 'application/json')
  function json(data, status = 200) {
    res.statusCode = status
    res.end(JSON.stringify(data))
  }
  try {
    if (p === '/health') return json({ ok: true })
    const evaluation = p.startsWith('/api/eval/')
    const chat = p === '/chat' || p.startsWith('/api/chat/')
    if (evaluation) requireThat(env.ENABLE_EVAL === 'true' && post, 404)
    else if (
      !chat &&
      !['/style.css', '/app.js'].includes(p) &&
      env.OPS_PASSWORD
    ) {
      if (
        req.headers.authorization !==
        'Basic ' + Buffer.from('ops:' + env.OPS_PASSWORD).toString('base64')
      ) {
        res.setHeader('WWW-Authenticate', 'Basic realm="Rescue Desk"')
        return json({}, 401)
      }
    }
    if (Object.hasOwn(files, p)) {
      const f = files[p]
      res.setHeader(
        'Content-Type',
        { html: 'text/html', css: 'text/css', js: 'text/javascript' }[
          f.split('.')[1]
        ] + '; charset=utf-8',
      )
      return res.end(readFileSync('public/' + f))
    }
    let b = {}
    if (post) {
      requireThat(req.headers['content-type']?.startsWith('application/json'))
      let raw = ''
      req.setEncoding('utf8')
      for await (const part of req) {
        raw += part
        requireThat(raw.length < 8192, 413)
      }
      try {
        b = JSON.parse(raw)
      } catch {
        return json({}, 400)
      }
    }
    if (p === '/api/eval/conversations') {
      const { awb, tms_api_key: key } = b
      requireThat(
        typeof key === 'string' &&
          key.length >= 6 &&
          key.length < 512 &&
          /^[\w-]{3,64}$/.test(awb),
      )
      let c = index.get(digest(key) + '/' + awb)
      if (!c) {
        const e = await client(key).find(awb)
        requireThat(e, 404)
        c = add(e, key)
      }
      suppress(c)
      return json({
        conversation_id: c.id,
        messages: c.state === 'Opted out' ? [] : replies(c).slice(0, 1),
      })
    }
    if (p === '/api/list') {
      const rows = []
      for (const c of cases.values())
        if (c.tenant === tenant) {
          const {
            id,
            brand,
            city,
            awb,
            state,
            reason,
            lang,
            created,
            finished,
            updated,
          } = c
          rows.push({
            contacted: c.events.some((e) => e.role === 'agent'),
            id,
            brand,
            city,
            awb,
            state,
            reason,
            lang,
            created,
            finished,
            updated,
          })
        }
      return json({ rows, sync })
    }
    const match = p.match(
      /^\/api\/(eval\/conversations|chat|desk)\/([\w-]+)(?:\/(messages|take|release|reply))?$/,
    )
    requireThat(match, 404)
    const [, scope, id, op] = match
    const c = cases.get(id)
    requireThat(c && (evaluation || c.tenant === tenant), 404)
    if (scope !== 'desk') requireThat(op === 'messages' || (chat && !op), 404)
    await serial(c, async () => {
      suppress(c)
      if (!post && !op) {
        const { key, tenant, contact, write, addr, draft, pending, ...view } = c
        return json(
          chat
            ? {
                state: c.state,
                brand: c.brand,
                events: c.events.filter((e) => e.role !== 'system'),
              }
            : view,
        )
      }
      requireThat(post && op)
      const before = c.events.length
      if (op === 'messages' || op === 'reply')
        requireThat(
          typeof b.text === 'string' && b.text.trim() && b.text.length <= 1500,
        )
      if (op === 'messages') {
        await receive(c, b.text.trim(), io(c))
        if (c.state === 'Opted out')
          for (const other of cases.values())
            if (!locks.has(other.id)) suppress(other)
      } else if (op === 'take' && active(c)) {
        c.state = 'Human'
        delete c.pending
        event(c, 'system', 'Desk took over')
      } else if (op === 'release' && c.state === 'Human') {
        c.state = 'Waiting'
        event(c, 'system', 'Automation resumed')
      } else if (op === 'reply' && c.state === 'Human') {
        requireThat(
          !/refund|discount|cashback|free (shipping|delivery)|छूट|रिफंड|தள்ளுபடி|பணம் திரும்ப/i.test(
            b.text,
          ),
          422,
        )
        event(c, 'ops', b.text)
      } else return json({}, 409)
      save(c)
      return json({ messages: replies(c, before) })
    })
  } catch (e) {
    json({ error: 'Request could not be completed' }, e.status || 503)
  }
}).listen(Number(env.PORT || 3000), env.HOST || '127.0.0.1', () =>
  console.log('Rescue desk ready'),
)
