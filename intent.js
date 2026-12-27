// Character n-gram nearest-neighbour model for short, informal messages.
// A match may prompt for details. It never authorizes a shipment change.
const examples = {
  slot: [
    'bring it again',
    'send it later',
    'come back another day',
    'try delivery again',
    'when can you deliver',
    'missed your call',
    'i was away',
    'phir se bhejo',
    'dobara bhejna',
    'ghar pe nahi tha',
    'baad mein aana',
    'फिर से भेजें',
    'दोबारा भेजिए',
    'மீண்டும் அனுப்பவும்',
  ],
  ADDRESS_ISSUE: [
    'wrong location',
    'house number is missing',
    'new building',
    'shifted my home',
    'change the street',
    'galat pata',
    'naya ghar',
    'पता बदलना है',
    'गलत पता',
    'வீட்டு எண் தவறு',
  ],
  COD_NOT_READY: [
    'short of cash',
    'no change',
    'cash nahi hai',
    'paise nahi hai',
    'pay by card',
    'pay digitally',
    'नकद नहीं है',
    'பணம் இல்லை',
  ],
  human: [
    'talk to support',
    'speak with someone',
    'connect me to a person',
    'call me please',
    'kisi se baat karni hai',
    'इंसान से बात',
    'உதவி மையம்',
  ],
}
function grams(text) {
  const v = new Set()
  for (const word of text.toLowerCase().split(/[^\p{L}\p{M}]+/u)) {
    if (!word) continue
    const w = ' ' + word + ' '
    for (let i = 0; i + 2 < w.length; i++) v.add(w.slice(i, i + 3))
  }
  return v
}
const refs = Object.entries(examples).flatMap(([label, phrases]) =>
  phrases.map((p) => [label, grams(p)]),
)
export function infer(text) {
  const input = grams(text)
  if (input.size < 5) return 'redirect'
  const scores = {}
  for (const [label, v] of refs) {
    let common = 0
    for (const g of v) if (input.has(g)) common++
    const score = common / Math.sqrt(input.size * v.size)
    scores[label] = Math.max(score, scores[label] || 0)
  }
  const [[label, top], [, second]] = Object.entries(scores).sort(
    (a, b) => b[1] - a[1],
  )
  return top >= 0.58 && top - second >= 0.12 ? label : 'redirect'
}
