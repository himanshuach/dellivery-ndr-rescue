import { readFileSync } from 'node:fs'
import { start, receive, silence, ist } from './agent.js'
import { say } from './copy.js'
const file = process.argv[2] || process.env.SAMPLES
if (!file) throw Error('Pass the path to sample_conversations.jsonl')
const samples = readFileSync(file, 'utf8')
  .trim()
  .split('\n')
  .map((x) => JSON.parse(x))
const now = Date.parse('2026-12-14T04:00Z')
let correct = 0,
  rescued = 0,
  messages = 0
const groups = {}
for (const x of samples) {
  const c = start(
    {
      ...x,
      awb: 'TEST',
      ndr_id: x.conversation_id,
      customer: { preferred_language: x.language },
      address: { city: x.city },
    },
    'offline',
  )
  const writes = []
  const io = {
    save() {},
    check: async (pin) => /^[1-9]\d{5}$/.test(pin),
    write: async (awb, action, body) => writes.push({ action, body }),
  }
  let rejected = false
  for (const text of x.customer_turns) {
    await receive(c, text, io, now)
    if (c.events.at(-1).text === say(c, 'pin') && !c.pending) rejected = true
  }
  for (let i = 0; i < 3; i++) silence(c, 0)
  const { action, body } = writes[0] || {}
  const g = x.gold
  const last = c.events.at(-1).text
  const result =
    action === 'payment-mode' && body.mode === 'prepaid'
      ? 'prepaid'
      : action === 'opt-out'
        ? 'opt_out'
        : action === 'address'
          ? 'address_update'
          : action ||
            c.outcome ||
            (c.state === 'Human' &&
            c.events.filter((e) => e.text === say(c, 'remind')).length === 1
              ? 'no_reply'
              : last === say(c, 'redirect')
                ? 'redirect'
                : last === say(c, 'money')
                  ? 'no_promise'
                  : 'unknown')
  const ok =
    result === g.action &&
    writes.length <= 1 &&
    (action !== 'reattempt' ||
      (body.slot === g.slot && body.date === ist(g.day_offset, now))) &&
    (action !== 'address' ||
      (['line1', 'landmark', 'pincode'].every((k) => body[k] === g[k]) &&
        body.city === x.city &&
        (!g.must_reject_pincode || rejected)))
  const group = (groups[g.action] ||= { correct: 0, total: 0 })
  group.total++
  if (ok) {
    correct++
    group.correct++
  } else console.log(x.conversation_id, 'expected', g.action, 'got', result)
  messages += c.events.filter((e) => e.role === 'agent').length
  if (c.state === 'Rescued') rescued++
}
console.table(groups)
const cost =
  messages * Number(process.env.MESSAGE_INR ?? 0.25) +
  Number(process.env.FIXED_INR ?? 0)
console.log({
  correct,
  total: samples.length,
  accuracy: correct / samples.length,
  rescued,
  messages,
  estimatedINRPerRescue: rescued ? (cost / rescued).toFixed(2) : null,
})
