# Delivery recovery pilot

## Where the desk loses time

An unsuccessful cash delivery creates a non-delivery report (NDR). About 18% of COD orders fail on the first attempt. Forty people in Gurugram work from a spreadsheet and reach around 35% of customers by phone. By the time someone answers, the courier may already be returning the parcel. A return costs the brand ₹150–200.

Customers need to correct a mistake in a language they use, say no without an argument, or stop messages. The desk needs a short exception queue and the original conversation. Dispatch needs one correct instruction before the next route is cut. Brand managers need proof that the parcel arrived and the intervention was economical.

## Five-day scope

1. Agree on failure reasons, allowed actions, baseline denominators and courier cutoffs with operations. Check TMS semantics against a test tenant.
2. Poll every open page, deduplicate reports, open a chat and record each interaction. Target first outreach within 30 minutes on new failures. Separate historical imports from this SLA.
3. Ask for a day and slot, a house number with landmark and serviceable PIN, or permission to switch COD to prepaid. Repeat the proposal in the customer's language. Require confirmation before dispatch changes or a return, including disputed orders. STOP takes effect immediately.
4. Give staff the transcript, timeline, filters and a way to pause automation. One reminder after 30 minutes of silence, then hand off after another 30. Close abusive chats politely.
5. Replay the samples, simulate outages and lost acknowledgements, review errors with the desk, then start with a small brand cohort.

The pilot uses web chat. No live WhatsApp delivery receipts, voice outreach, card collection, compensation, courier routing or changes across cities. The TMS owns payment links. Address correction and link issuance alone cannot establish delivery.

## Measurement

| Question | Measure and target |
| --- | --- |
| Are returns falling? | On mature pilot NDR cohorts, final returns divided by unique affected shipments. Confirm that the reported 31% uses this denominator before targeting below 24% in four weeks. |
| Are second runs useful? | Delivered on re-attempt divided by completed re-attempts, above 70%. Report pending runs separately. |
| Is contact timely? | Share of eligible new NDRs with outreach within 30 minutes, target 100%. Track customer replies separately and compare with 35% phone reach. |
| Is the desk faster? | Median first contact to disposition under two hours. Also report unresolved age and p90 by language. |
| Is it economical? | Messages, infrastructure and desk time divided by incremental delivered shipments versus holdout. Investigate above ₹10 per rescue. |

In week one, randomize eligible shipments within brand and reason between the existing desk and chat-first workflow. Keep assignment stable per customer. Review disputed bookings daily, compare opt-outs, escalation age, delivery outcomes and write errors by language. Wait for both cohorts to mature before claiming freight savings.

## Stop conditions

Pause automated writes on any duplicate booking or unconfirmed change. Compare the customer’s confirmation, stored operation and courier timeline before retrying. Stop outbound messaging on any post-opt-out contact. Escalate unsupported addresses, ambiguous intent and inconsistent TMS state. Before scaling, agree on access roles, retention, language review and the dispatch team's correction procedure.
