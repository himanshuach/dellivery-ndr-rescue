# Walkthrough

## Three-minute demo

1. Filter to Waiting and Unreachable. Open Customer chat in a second window. Try “kal shaam” or “நாளை காலை”. If tomorrow is Sunday, use the following day. Check the date in the proposal, change the slot, then confirm. Inspect Timeline.
2. Filter to Address issue. Send “Flat 4, Park Road, near City Library, pin 11001”, then “110016”. Check that the house and landmark survived. Confirm only after checking the city.
3. Pick an open chat. Take over, send a manual message and verify the customer sees it. Send STOP from the customer tab. The reply box closes. No further reminder should appear.

## If a courier gets the wrong slot

“I’m sorry we sent a courier at the wrong time. I’ll pause the affected booking flow now and ask dispatch to hold this run. Let’s compare what the customer confirmed in IST with the exact date and slot the transport system accepted. I’ll check whether there’s one incorrect booking or two bookings before asking anyone to change it. I’ll give you a count of affected shipments and an update in 30 minutes.”

Get the route lead to correct the manifest through the approved process. The sandbox has no undo endpoint. Contact the customer only if permitted, confirm a valid replacement and verify it in the courier view. Check other cases using the same date parser and retry path. Add the transcript as a redacted regression test, review it with the desk and restart on a small cohort.

## Trade-offs

Polling avoids relying on a webhook that can drop events. At 50 events per page the seed requires 40 reads, so a full pass spans more than one rate window. Keep the evaluator on its own tenant. A single worker serializes shipment changes. Replicas would require shared locks, durable jobs and a shared rate limiter. Structured proposals are easier to audit than unrestricted replies, but novel phrasing and ambiguous addresses still need people.
