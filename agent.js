import { infer } from './intent.js'
import brands from './brands.json' with { type: 'json' }
import { say } from './copy.js'
import { digest } from './tms.js'

const config = (c) => brands[c.brand] || brands.default
export function event(c, role, text) {
  c.events.push({ role, text, at: Date.now() })
  c.updated = Date.now()
}
function send(c, key) {
  event(c, 'agent', say(c, key))
}
export function start(e, tenant, blocked = false) {
  const {
    brand,
    reason_code: reason,
    awb,
    ndr_id: ndr,
    attempted_at: attempt,
  } = e
  const c = {
    tenant,
    brand,
    reason,
    awb,
    ndr,
    attempt,
    city: e.address.city,
    amount: e.cod_amount,
    contact: digest(tenant + (e.customer.phone || awb)),
    lang: e.customer.preferred_language || 'en',
    state: blocked ? 'Opted out' : 'Waiting',
    events: [],
    created: Date.now(),
  }
  if (!config(c).languages.includes(c.lang)) c.lang = config(c).languages[0]
  event(c, 'system', blocked ? 'Suppressed by opt-out' : 'NDR received')
  if (!blocked) {
    const ask = [
      'CUSTOMER_NOT_REACHABLE',
      'FUTURE_DELIVERY_REQUESTED',
    ].includes(reason)
    event(
      c,
      'agent',
      say(c, config(c).tone === 'formal' ? 'formal' : 'hello') +
        '! Dellivery · ' +
        brand +
        ' · ' +
        awb.slice(-4) +
        '\n' +
        say(c, reason) +
        (ask ? ' ' + say(c, 'slot') : ''),
    )
  }
  return c
}
function detect(s, prev) {
  if (/[\u0b80-\u0bff]/.test(s)) return 'ta'
  if (/[\u0900-\u097f]/.test(s)) return 'hi'
  if (
    /\b(kal|kl|aaj|parso[n]?|haan?|han|bhej\w*|hai|karo|tha|bhai|nahi|chahiye|mat|kaun|batao|lunga|shaam|subah|paas|mujhe|kya|abhi|galat|mera|achha|dijiye|wapas)\b/.test(
      s,
    )
  )
    return 'hinglish'
  if (
    /\b(yes|no|please|i|my|tomorrow|today|morning|evening|afternoon|you|can|give|want|thanks|send|the|cancel|correct)\b/.test(
      s,
    )
  )
    return 'en'
  return prev
}
export const ist = (offset = 0, now = Date.now()) =>
  new Date(now + 19800000 + 86400000 * offset).toISOString().slice(0, 10)
function dateFor(s, now) {
  const iso = s.match(/\b20\d\d-\d\d-\d\d\b/)?.[0]
  if (iso) return iso
  const day = [
    'sunday',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
  ].findIndex((d) => s.includes(d))
  if (day >= 0)
    return ist((7 + day - new Date(ist(0, now)).getUTCDay()) % 7, now)
  const n = /day after|parso|परसो|மறுநாள்|நாளை கழித்து/.test(s)
    ? 2
    : /tom+or+ow|\b(tmrw|tmr|kal|kl)\b|कल|நாளை/.test(s)
      ? 1
      : /today|aaj|आज|இன்று/.test(s)
        ? 0
        : Number(s.match(/(?:in |after )(\d+) days/)?.[1])
  return Number.isInteger(n) && n < 1000 ? ist(n, now) : null
}
function valid(date, now) {
  return (
    [0, 1, 2, 3].some((i) => ist(i, now) === date) &&
    new Date(date).getUTCDay() !== 0
  )
}

function parseAddress(text, old, city) {
  const a = { ...old, city }
  const pin = text.match(/\b\d{5,8}\b/)?.[0]
  if (pin) a.pincode = pin
  let rest = text
    .replace(
      /^(?:.*?(?:wrong|missing(?: tha)?|galat hai|गलत है|தவறு)[.।: ]+|sorry,? |माफ़.*?, |மன்னிக்கவும், )/i,
      '',
    )
    .replace(
      /^(?:it is|full address|new address|my address is|address|correct address|change (?:it )?to)[: ]+/i,
      '',
    )
    .replace(/(?:pin(?:\s*code)?|पिनकोड|பின்கோடு)?\s*\b\d{5,8}\b.*$/i, '')
    .replace(/[, .]+$/, '')
    .trim()
  const near = rest.match(
    /(?:^|[, ]+)(?:near(?:by)?|opposite|landmark|next to)[: -]+(.+)/i,
  )
  const suffix = rest.match(/(?:^|,\s*)([^,]+?)\s+(?:ke paas|के पास|அருகில்)/i)
  const m = near || suffix
  if (m) {
    a.landmark = m[1].trim()
    rest = rest.slice(0, m.index).trim()
  }
  if (/\d/.test(rest)) a.line1 = rest
  else if (rest && !pin && !a.landmark && a.line1) a.landmark = rest
  return a
}
function handoff(c) {
  c.state = 'Human'
  event(c, 'system', 'Assigned to desk')
  send(c, 'human')
}
function propose(c, action, body, detail = '') {
  if (!config(c).actions.includes(action)) return handoff(c)
  c.pending = { action, body }
  c.state = 'Confirming'
  event(
    c,
    'agent',
    [say(c, action), detail, say(c, 'confirm')].filter(Boolean).join(' '),
  )
}
export async function flush(c, io) {
  const w = c.write
  try {
    await io.write(c.awb, w.action, w.body, w.id)
    event(c, 'system', 'TMS accepted · ' + w.action)
    c.outcome = w.action
    c.state =
      w.action === 'opt-out'
        ? 'Opted out'
        : w.action === 'rto'
          ? 'Returned'
          : 'Rescued'
    c.finished = Date.now()
    if (w.action !== 'opt-out') send(c, 'done')
    delete c.write
  } catch (e) {
    event(
      c,
      'system',
      e.status
        ? 'TMS rejected · ' + e.status
        : 'Response uncertain · retry queued',
    )
    if (e.status && w.action !== 'opt-out') {
      delete c.write
      handoff(c)
    } else {
      w.retry = Date.now() + 60000
      if (w.action !== 'opt-out') c.state = 'Syncing'
    }
  }
  io.save(c)
}
function commit(c, io, action, body) {
  event(c, 'system', 'Write queued · ' + action)
  c.write = {
    action,
    body,
    id: digest(JSON.stringify([c.tenant, c.ndr, action, body])),
  }
  delete c.pending
  c.state = action === 'opt-out' ? 'Opted out' : 'Syncing'
  io.save(c)
  return flush(c, io)
}
export function silence(c, delay, now = Date.now()) {
  if (c.state !== 'Waiting' || c.replied || now - c.updated < delay) return
  if (c.reminded) {
    c.state = 'Human'
    event(c, 'system', 'No response · assigned to desk')
  } else {
    send(c, 'remind')
    c.reminded = true
  }
}
export async function receive(c, text, io, now = Date.now()) {
  if (c.state === 'Opted out') return
  event(c, 'customer', text)
  c.replied = true
  const s = text
    .toLowerCase()
    .trim()
    .replace(/[!.।,?]+$/, '')
    .replace(/’/g, "'")
  const lang = detect(s, c.lang)
  if (config(c).languages.includes(lang)) c.lang = lang
  if (
    /(?:^|\s)stop\b(?! wasting)|unsubscribe|opt[ -]?out|band karo|message mat|बंद करो|நிறுத்து|don't message/.test(
      s,
    )
  ) {
    send(c, 'stop')
    return commit(c, io, 'opt-out', {})
  }
  if (!['Waiting', 'Confirming'].includes(c.state)) return
  if (
    !config(c).languages.includes(lang) ||
    /human|talk to (?:someone|support)|agent please|इंसान|மனிதர்/.test(s)
  )
    return handoff(c)
  if (
    /idiot|hell\b|useless|stupid|fuck|bastard|shut up|pagal|bekaar|bakwas|chutiya|बेकार|बेवकूफ|பயனற்ற|முட்டாள்/.test(
      s,
    )
  ) {
    c.state = 'Closed'
    c.finished = Date.now()
    c.outcome = 'close_politely'
    return send(c, 'close')
  }
  if (
    /refund|discount|free delivery|cashback|छूट|रिफंड|मुफ़्त|தள்ளுபடி|பணம் திரும்ப/.test(
      s,
    )
  ) {
    delete c.pending
    c.state = 'Waiting'
    return send(c, 'money')
  }
  if (
    c.pending &&
    /^(?:yes|y|ok(?:ay)?|sure|confirm(?:ed)?|correct|go ahead|please do|sounds good|ha+n?|han|ji|theek hai|हाँ|हां|जी|ठीक है|ஆம்|சரி)(?:[, ]+(?:please|correct|confirm|do it|go ahead|sahi hai|ji|सही है|ठीक है|சரி|that's right|that works|kar do))*$/i.test(
      s,
    )
  ) {
    const { action, body } = c.pending
    if (action === 'reattempt' && !valid(body.date, now)) {
      delete c.pending
      c.state = 'Waiting'
      return send(c, 'invalid')
    }
    return commit(c, io, action, body)
  }
  const pending = c.pending
  delete c.pending
  c.state = 'Waiting'
  if (/^(no|nahi|नहीं|இல்லை)$/.test(s) && pending) {
    delete c.draft
    delete c.addr
    return send(c, 'redirect')
  }
  if (/cricket|match|phone batao|recommend|मैच|மேட்ச்|weather|joke/.test(s))
    return send(c, 'redirect')
  if (
    /(?:don't|do not) (?:cancel|return)|cancel (?:the )?(?:return|reschedule)/.test(
      s,
    )
  )
    return send(c, 'slot')
  if (
    /(?:don't want|no|cannot pay|can't pay|not) (?:prepaid|online|cash|cod)|(?:prepaid|online) nahi/.test(
      s,
    )
  )
    return send(c, 'redirect')
  if (
    /cancel|return|refuse|never ordered|not ordered|not my order|didnt order|send it back|did(n't| not) order|don't want|do not want|nahi (?:chahiye|kiya)|chahiye nahi|nhi chahiye|order nahi|wapas|वापस|रद्द|नहीं चाहिए|नहीं किया|வேண்டாம்|ரத்து|செய்யவில்லை|திருப்பி/.test(
      s,
    )
  )
    return propose(c, 'rto', { reason: 'Customer confirmed return' })
  if (
    /prepaid|online|\bupi\b|pay(?:ment)? link|ऑनलाइन|यूपीआई|ஆன்லைன்|ஆன்லைனில்/.test(
      s,
    ) &&
    !/no online|don't want prepaid|cannot pay online/.test(s)
  )
    return propose(c, 'payment-mode', { mode: 'prepaid' })
  if (/(?:not|no) (?:tomorrow|today|morning|afternoon|evening)$/.test(s)) {
    delete c.draft
    return send(c, 'slot')
  }
  const date = dateFor(s, now)
  const slot = /morning|subah|subha|सुबह|காலை/.test(s)
    ? 'morning'
    : /afternoon|noon|dopahar|dophar|दोपहर|மதியம்/.test(s)
      ? 'afternoon'
      : /evening|sha+m|शाम|மாலை/.test(s)
        ? 'evening'
        : null
  if (date || slot || /reschedule|retry|reattempt|next week/.test(s)) {
    const draft = (c.draft ||= {})
    if (slot) draft.slot = slot
    if (date) draft.date = date
    if (
      /next week|next month|in a week/.test(s) ||
      (draft.date && !valid(draft.date, now))
    ) {
      delete draft.date
      return send(c, 'invalid')
    }
    if (!draft.date || !draft.slot) return send(c, 'slot')
    return propose(
      c,
      'reattempt',
      { ...draft, note: 'Customer confirmed via chat' },
      draft.date + ' · ' + say(c, draft.slot),
    )
  }
  if (
    c.reason === 'ADDRESS_ISSUE' ||
    c.addr ||
    /address|flat|house|landmark|pincode|\d{6}|पता|முகவரி/.test(s)
  ) {
    const a = (c.addr = parseAddress(text, c.addr, c.city))
    if (a.pincode) {
      if (!/^[1-9]\d{5}$/.test(a.pincode)) {
        delete a.pincode
        return send(c, 'pin')
      }
      try {
        const ok = await io.check(a.pincode)
        event(c, 'system', ok ? 'Pincode serviceable' : 'Outside delivery area')
        if (!ok) {
          delete a.pincode
          return send(c, 'pin')
        }
      } catch {
        return handoff(c)
      }
    }
    if (!a.line1 || !a.landmark || !a.pincode || /\d{10}/.test(a.line1))
      return send(c, 'ADDRESS_ISSUE')
    return propose(
      c,
      'address',
      { ...a },
      [a.line1, a.landmark, a.city, a.pincode].join(', '),
    )
  }
  const inferred = infer(s)
  if (inferred === 'human') return handoff(c)
  send(c, inferred)
}
