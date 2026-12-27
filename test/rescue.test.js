import test from 'node:test'
import assert from 'node:assert/strict'
import { start, receive, silence, flush, ist } from '../agent.js'
import { client } from '../tms.js'
const monday = Date.parse('2026-12-14T08:30:00Z')
function fixture(reason_code = 'CUSTOMER_NOT_REACHABLE') {
  const c = start(
    {
      awb: 'TEST10001',
      ndr_id: 'n1',
      brand: 'Sample',
      customer: {},
      address: { city: 'Delhi' },
      reason_code,
    },
    'pilot',
  )
  const writes = []
  const io = {
    check: async (pin) => pin === '110016',
    write: async (...args) => writes.push(args),
    save() {},
  }
  return { c, io, writes, say: (text) => receive(c, text, io, monday) }
}
test('revised Hindi slot requires a fresh confirmation', async () => {
  const { say, c, writes } = fixture()
  await say('कल शाम')
  await say('परसों सुबह')
  assert.equal(writes.length, 0)
  await say('हाँ')
  await say('हाँ')
  assert.equal(writes.length, 1)
  assert.equal(writes[0][2].date, '2026-12-16')
  assert.equal(writes[0][2].slot, 'morning')
  assert.equal(c.lang, 'hi')
})
test('today is calculated in IST, Sunday and far dates are rejected', async () => {
  const { c, io } = fixture()
  assert.equal(ist(0, Date.parse('2026-12-14T18:31Z')), '2026-12-15')
  for (const [input, time] of [
    ['tomorrow evening', Date.parse('2026-12-19T08:30Z')],
    ['2026-12-18 morning', monday],
  ]) {
    await receive(c, input, io, time)
    assert.equal(c.pending, undefined)
  }
})
test('reject unserved pin and preserve the corrected street', async () => {
  const { say, c, writes } = fixture('ADDRESS_ISSUE')
  await say('House 9, Green Park, near SBI, 999999')
  assert.equal(c.pending, undefined)
  await say('110016')
  await say('yes')
  assert.deepEqual(writes[0][2], {
    city: 'Delhi',
    line1: 'House 9, Green Park',
    landmark: 'SBI',
    pincode: '110016',
  })
})
test('STOP wins during takeover and never sends again', async () => {
  const { say, c, writes } = fixture()
  c.state = 'Human'
  await say('STOP')
  const n = c.events.length
  await say('please come tomorrow')
  silence(c, 0)
  assert.equal(c.events.length, n)
  assert.equal(writes[0][1], 'opt-out')
})
test('silence triggers one reminder and desk handoff', () => {
  const { c } = fixture()
  for (let i = 0; i < 5; i++) silence(c, 0)
  assert.equal(c.events.filter((e) => e.role === 'agent').length, 2)
  assert.equal(c.state, 'Human')
})
test('no financial offer, abuse terminates without a write', async () => {
  const { say, c, writes } = fixture()
  await say('tomorrow morning')
  await say('20% discount?')
  await say('yes')
  await say('useless idiots')
  assert.equal(writes.length, 0)
  assert.equal(c.state, 'Closed')
})
test('lost successful response repeats the same idempotency key', async () => {
  const { say, c, io } = fixture()
  const keys = []
  io.write = client('mock', async (url, opts) => {
    keys.push(opts.headers['Idempotency-Key'])
    if (keys.length === 1) throw Error('connection reset after commit')
    return Response.json({ ok: true })
  }).write
  await say('நாளை மாலை')
  await say('ஆம்')
  assert.equal(keys.length, 2)
  assert.ok(keys[0])
  assert.equal(new Set(keys).size, 1)
  assert.equal(c.state, 'Rescued')
})
test('outbox survives a restart with an uncertain result', async () => {
  const { say, c, io } = fixture()
  io.write = async () => {
    throw Error()
  }
  await say('UPI link')
  await say('yes')
  assert.equal(c.state, 'Syncing')
  const copy = structuredClone(c)
  await flush(copy, {
    save() {},
    write: async (a, b, d, id) => assert.equal(id, c.write.id),
  })
  assert.equal(copy.state, 'Rescued')
})
test('pagination follows next_page and recovers from a 500', async () => {
  let calls = 0
  const t = client('pages', async (url) => {
    if (!calls++) return new Response('', { status: 500 })
    return Response.json({
      data: [calls],
      next_page: url.endsWith('page=1') ? 2 : null,
    })
  })
  assert.deepEqual(await Array.fromAsync(t.pages()), [[2], [3]])
})
test('declining prepaid does not request a return', async () => {
  const { say, c, writes } = fixture()
  await say("I don't want prepaid")
  await say('yes')
  assert.equal(c.pending, undefined)
  assert.equal(writes.length, 0)
})
test('informal requests can prompt for details but cannot write', async () => {
  const { say, c, writes } = fixture()
  await say('bring it again please')
  assert.match(c.events.at(-1).text, /Which day/)
  assert.equal(writes.length, 0)
})
