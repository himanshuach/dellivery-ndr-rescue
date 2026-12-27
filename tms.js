import { setTimeout as sleep } from 'node:timers/promises'
import { createHash } from 'node:crypto'

export const digest = (value) =>
  createHash('sha256').update(value).digest('hex')
const buckets = new Map()
async function acquire(key) {
  const id = digest(key)
  if (!buckets.has(id)) buckets.set(id, { times: [], pause: 0 })
  const b = buckets.get(id)
  while (true) {
    const now = Date.now()
    b.times = b.times.filter((t) => now - t < 60050)
    const wait =
      Math.max(b.pause, b.times.length >= 30 ? b.times[0] + 60050 : 0) - now
    if (wait <= 0) {
      b.times.push(now)
      return b
    }
    await sleep(wait)
  }
}

export function client(key, transport = fetch) {
  async function request(route, body, token) {
    for (let i = 0; i < 5; i++) {
      const b = await acquire(key)
      try {
        const response = await transport(
          'https://d2fx6o52qv8n2b.cloudfront.net/v1/' + route,
          {
            method: body ? 'POST' : 'GET',
            redirect: 'error',
            signal: AbortSignal.timeout(9000),
            headers: {
              Authorization: 'Bearer ' + key,
              'Content-Type': 'application/json',
              ...(token && { 'Idempotency-Key': token }),
            },
            body: JSON.stringify(body),
          },
        )
        if (response.ok)
          return response.status === 204 ? {} : await response.json()
        if (response.status === 429) {
          const h = response.headers.get('Retry-After')
          b.pause =
            Date.now() +
            (Number(h) * 1000 || Date.parse(h) - Date.now() || 3000)
        } else if (response.status < 500 && response.status !== 408)
          throw Object.assign(new Error('TMS rejected request'), {
            status: response.status,
          })
      } catch (e) {
        if (e.status) throw e
      }
      if (i < 4) await sleep(350 * 2 ** i + Math.random() * 200)
    }
    throw new Error('TMS unavailable')
  }
  return {
    request,
    async find(awb) {
      const { data } = await request('ndr?awb=' + encodeURIComponent(awb))
      return data.find((row) => row.awb === awb)
    },
    async *pages() {
      let page = 1
      while (page) {
        const r = await request('ndr?status=open&per_page=50&page=' + page)
        yield r.data
        page = r.next_page
      }
    },
    async check(pin) {
      return (await request('pincodes/' + pin)).serviceable === true
    },
    write: (awb, action, body, id) =>
      request('shipments/' + encodeURIComponent(awb) + '/' + action, body, id),
  }
}
