# Dellivery NDR Rescue

A multilingual recovery desk for cash-on-delivery failures. One Node.js 24 process serves the customer chat, operations console, TMS poller and retry worker. No external packages or model credentials required.

[Live demo](https://dellivery-ndr-rescue-8ael.onrender.com/) · [Architecture](ARCHITECTURE.md) · [Discovery](docs/discovery.md) · [Demo and incident walkthrough](docs/walkthrough.md)

## Setup and test logins

Use Node.js 24 with npm. Clone the repo and run these commands from its root. Copy [.env.example](.env.example) only on first setup. Keep an existing .env intact.

```sh
cp -n .env.example .env
npm start
```

Open http://127.0.0.1:3000 and select **Customer chat**. Without a key, the desk uses 24 fictional cases and simulated writes. The demo rejects 999999 as an example of an unserved PIN. A sandbox tenant uses the live serviceability endpoint.

For the live desk, create a tenant and store the returned key as TMS_API_KEY in a private .env file, then restart. Never commit the response.

```sh
curl -X POST https://d2fx6o52qv8n2b.cloudfront.net/v1/sandbox/tenants \
  -H 'Content-Type: application/json' -d '{"name":"Rescue pilot"}'
```

| Variable | Default and purpose |
| --- | --- |
| TMS_API_KEY | Omitted for demo. A key enables polling of all open NDR pages. |
| ENABLE_EVAL | Set to true to expose both evaluation routes. |
| OPS_PASSWORD | Basic auth for the desk, username ops. Set before exposing a real tenant and terminate TLS upstream. Customer links are bearer capabilities. |
| REMINDER_MINUTES / POLL_MINUTES | 30 between silence checks and 5 between completed feed passes. |
| HOST / PORT | 127.0.0.1 and 3000 locally. The Docker image listens on all interfaces. |
| DB_PATH / DATA_KEY | rescue.db and a generated adjacent key file. For persistent hosting mount a private volume and set a stable high-entropy secret. |

**Test access.** No login is required for the public demo. Select a Waiting shipment, open Customer chat and try “tomorrow morning” on a valid day. Switch back to the desk to inspect the timeline. Demo conversations are shared, so use fictional details only. For a password-protected private desk, use username `ops` and the locally configured `OPS_PASSWORD`. The evaluation routes use the supplied sandbox key and conversation ID.

## Feature status

| Feature | Status |
| --- | --- |
| Polling, pagination, throttling and idempotent write-back | Implemented and tested against the sandbox |
| Web chat, four languages, confirmation, opt-out, reminder and handoff | Implemented |
| Filters, timeline, takeover and recovery metrics | Implemented |
| Per-brand settings, sample replay and cost estimate | Implemented |
| PIN serviceability | Live with a sandbox key, simulated in the public demo |
| Evaluation hooks | Enabled on Render. Set ENABLE_EVAL=true to test locally |
| Outbound voice and direct WhatsApp integration | Outside the pilot |
| Durable cloud storage and measured RTO reduction | Pending production rollout |

## Evaluation contract

The test tenant is selected by the supplied key, independently of the demo desk. Send JSON with Content-Type application/json.

```text
POST /api/eval/conversations
{"awb":"<sandbox AWB>","tms_api_key":"<tenant key>"}
→ {"conversation_id":"<id>","messages":[{"text":"..."}]}

POST /api/eval/conversations/<id>/messages
{"text":"kal shaam"}
→ {"messages":[{"text":"..."}]}
```

Confirm the proposed action with a second message. The handler waits for the write and its retries. A prolonged outage leaves a pending operation for recovery without claiming success. Replaying a completed confirmation produces an empty messages array.

## Design

The feed opens a reason-specific thread in English, Hindi, Hinglish or Tamil. A local character-trigram nearest-neighbour classifier handles informal requests that miss the explicit intent rules. It can ask a follow-up or route to staff, and cannot authorize a write. Local language detection and slot extraction keep phone numbers and addresses out of remote prompts. Only the TMS receives required shipment data. Brand tone, allowed actions and languages live in brands.json. Changes require a restart.

The desk refreshes every four seconds. Human takeover suspends automated replies and clears the pending proposal. Staff can reply and resume automation. STOP bypasses takeover, suppresses further contact locally and initiates an opt-out write. A single reminder precedes silent handoff. No transcript, key or raw TMS error is printed to the application log. SQLite stores encrypted transcripts and pending writes. Protect the database and its key separately in production.

The TMS client follows next_page and meters 30 calls per rolling minute per key. Network errors and 5xx responses retry with exponential backoff and jitter. A 429 pauses that key. Before sending a write the worker persists its payload and stable Idempotency-Key. Retries and restart recovery reuse it. Permanent rejections go to the desk.

**Metrics.** Contacted counts chats with an outbound message. Resolved counts accepted actions, returns and polite closures. Rescued is accepted reschedules, address changes and prepaid switches divided by contacted chats. Median resolution uses first contact to closure. These are workflow proxies. A payment link can remain unpaid and an updated address may still require dispatch.

## Verification

```sh
npm test
npm run eval -- /path/to/sample_conversations.jsonl
```

The replay uses a fixed Monday in IST and a simulated TMS. It checks outcomes, structured fields, malformed PIN correction and reminder behavior. The supplied 300 examples yielded 300 matches, 183 rescue actions and 820 outbound messages. These examples informed development. They do not estimate accuracy on unseen traffic. At an illustrative ₹0.25 per outbound message and zero fixed cost, ₹205 / 183 = ₹1.12 per accepted rescue action. Override MESSAGE_INR and FIXED_INR for other assumptions. Real economics require staffing, channel invoices and delivery outcomes.

## Deployment

Deploy render.yaml as a single Docker web service or build the Dockerfile directly. Health endpoint is /health. The free Render configuration uses ephemeral storage. Sleep interrupts timers and restarts can discard chats, keys and opt-outs. Use only synthetic shipments there. For a real rollout require durable storage, authenticated customer sessions, individual staff access, retention controls and always-on workers. Keep evaluation routes off outside the test window.


## AI usage log

| Date | Tool | Work performed |
| --- | --- | --- |
| 27 Dec 2026 | OpenAI Codex | Analyzed the supplied brief and examples, designed the workflow, and generated the backend, local classifier, multilingual responses, web interfaces and TMS integration. |
| 27 Dec 2026 | OpenAI Codex | Wrote and ran tests and the replay harness, fixed extraction errors, checked sandbox writes, prepared documentation and deployed the pilot to Render. |

The running application uses local rules, example-based classification and response templates. It makes no hosted language-model calls.
