# Dellivery NDR Rescue architecture

The pilot runs one Node.js 24 process. It owns conversation state, scheduled work, HTTP routes and the TMS client.

```mermaid
flowchart TD
    Feed[Open NDR feed] -->|50 per page| Client[tms.js]
    Client -->|New reports| Server[server.js]
    Eval[Evaluation hooks] -->|AWB and tenant key| Server
    Chat[Customer web chat] <-->|Messages| Server
    Desk[Operations console] <-->|Timeline and takeover| Server
    Server <-->|Serialized conversation updates| Agent[agent.js]
    Agent --> Language[intent.js and copy.js]
    Agent -->|Store confirmed operation| DB[(Encrypted SQLite)]
    Server <-->|Save and restore cases| DB
    Agent -->|PIN check or write with stable key| Client
    Client <-->|Sandbox API| TMS[Transport system]
```

## One shipment, end to end

1. The poller walks open NDR pages and schedules another pass five minutes after completion. For a new evaluation session the server looks up the AWB using the supplied sandbox key. The public demo instead seeds 24 fictional cases and simulates writes.
2. The server reuses the indexed case when the tenant, AWB and report match. It checks contact suppression before opening the chat. The first message depends on the reason and language.
3. A per-conversation promise chain processes incoming turns in order. Rules extract dates, addresses and payment preferences. A character-trigram classifier can ask a follow-up or route to staff. Only validated proposals reach confirmation.
4. For example, “kal shaam” becomes a proposed IST date and evening slot. The desk rejects Sundays and dates outside today through three days ahead. A revision requires a fresh confirmation. Address changes require a landmark and a serviceable PIN.
5. On confirmation, the agent saves the operation before sending it. The TMS receives the same idempotency key on every retry. An acknowledgement adds a timeline event and completes the case. An uncertain write remains queued. A permanent rejection goes to staff, except opt-out, which stays suppressed and retries.
6. STOP immediately suppresses further outreach. Takeover clears the pending proposal. After initial silence the worker sends one reminder at 30 minutes, then assigns the case to the desk after another 30 minutes.

## Data model

SQLite uses write-ahead logging. Each row in `cases(id TEXT PRIMARY KEY, data BLOB)` contains a conversation UUID and an AES-256-GCM encrypted JSON record. The first 12 bytes are the IV, followed by a 16-byte authentication tag and ciphertext.

| Record fields | Purpose |
| --- | --- |
| id, tenant, ndr, awb, contact | Conversation, hashed tenant identifier, report, shipment and tenant-scoped contact hash |
| key | Sandbox credential encrypted with the record for deferred retries. Excluded from browser responses |
| brand, city, amount, reason, lang | Context for the opening message and brand policy |
| state, draft, addr, pending | Current phase, partial inputs and proposed action awaiting confirmation |
| write | Action, payload, stable operation ID and optional next retry time |
| events | Ordered entries with role, text and timestamp for the transcript and timeline |
| created, updated, finished, outcome, reminded, replied | Metrics, final disposition and reminder control |

At startup the server reconstructs in-memory lookups by conversation ID and tenant plus AWB, along with opt-out suppression. The five-second worker checks pending writes and reminder deadlines. The operations desk refreshes every four seconds and chat every two seconds.

## Reliability and trade-offs

- **Polling** recovers reports missed by unreliable webhooks. A 2,000-record import takes 40 successful reads and spans multiple rate windows. A production webhook could reduce first-contact latency.
- **Write recovery** uses a SHA-256 digest of tenant, report ID, action and payload. The TMS must honor the key. Each call has a nine-second timeout and up to five immediate attempts. The client respects Retry-After and limits each key to 30 calls per rolling minute. Uncertain operations retry after a minute.
- **Local processing** limits external data sharing and keeps responses auditable. Novel wording can require clarification. The pilot uses web chat and does not deliver WhatsApp notifications or voice calls.
- **Single process** keeps setup simple. Multiple replicas need shared locking, durable jobs and rate limiting. Free hosting can sleep or lose local state. Use durable storage, managed keys, staff authentication and verified customer sessions before handling real shipments.
- **Metrics** count accepted recovery actions. Confirm actual RTO reduction by joining final courier outcomes to a comparable holdout cohort.
