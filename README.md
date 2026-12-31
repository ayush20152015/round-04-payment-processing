# Payments API

## Overview

Online shops use this service to take payments. It asks a payment gateway to charge the customer, keeps the
status of every payment, and records every movement of money in a ledger. Finance calculates what each
merchant is owed from that ledger.

Everything is simulated: no real money and no external service is involved. `npm start` uses a simulated
gateway that declines amounts ending in 13. Data is kept in memory.

## What already works

- Creating and reading payments
- Charging a payment, including declined ones
- Cancelling a pending payment
- Full refunds, and listing the ledger entries of a payment

## Required changes

1. **Idempotency.** Clients repeat requests after network problems. Creating a payment and refunding one must
   be safe to repeat with the same `Idempotency-Key`.
2. **Duplicate processing.** A payment must never be charged twice, whatever the timing of the requests.
3. **Gateway failures.** An unreachable gateway must not lose or block a payment.
4. **Validation.** Reject invalid payments as documented below.

## Bug reports

**PAY-301: Customer charged twice.** The customer clicked "Pay" twice. We store one successful payment, but
the bank shows two charges.

**PAY-304: Paid but not in the ledger.** The database had a short outage. Afterwards some payments were
`succeeded` without any ledger entry. *Expected:* the payment and its ledger entry are stored together or not
at all.

**PAY-306: We returned more than we received.** Several partial refunds of one payment added up to more than
its amount. It happens with refunds a day apart as well as with refunds at the same moment.

**PAY-309: Cancelled after payment.** The shop shows an order as cancelled although the customer paid.

**PAY-310: Declined payments come back to life.** Payments that were declined were charged later.

**PAY-312: Wrong merchant balance.** Merchants with several payments see a balance that is far too low.

**PAY-315: Negative payout.** The net amount of very small payments is below zero, and finance finds fees that
are one unit too low.

## API

`POST /api/payments` and `POST /api/payments/:id/refund` need an `Idempotency-Key` header with 1 to 100
characters.

Errors look like `{ "error": { "code": "INVALID_STATE", "message": "..." } }`. Invalid input answers `400`, and
an unknown payment `404`.

| Method and path | Body | Success | Other errors |
|---|---|---|---|
| `POST /api/payments` | see below | `201` and the payment | `409`, `422` (idempotency) |
| `GET /api/payments/:id` | none | `200` | |
| `POST /api/payments/:id/process` | none | `200` and the payment, also when it was declined | `409` `INVALID_STATE`, `502` `GATEWAY_UNAVAILABLE` |
| `POST /api/payments/:id/cancel` | none | `200` and the payment | `409` `INVALID_STATE` |
| `POST /api/payments/:id/refund` | `{ "amount": 500 }`, or `{}` for all that is left | `200` and the payment | `402` `REFUND_DECLINED`, `409`, `422`, `502` |
| `GET /api/payments/:id/transactions` | none | `200` and `{ "data": [entry] }` | |
| `GET /api/merchants/:id/balance` | none | `200` and `{ "merchantId", "balances": { "INR": 9450 } }` | |

```json
{ "merchantId": "shop_1", "amount": 10000, "currency": "INR", "description": "Order 77" }
```

```json
{
  "id": "pay_1", "merchantId": "shop_1", "amount": 10000, "currency": "INR", "description": "Order 77",
  "fee": 550, "net": 9450, "refundedAmount": 0, "status": "pending", "failureReason": null,
  "createdAt": "2025-03-01T09:00:00.000Z", "updatedAt": "2025-03-01T09:00:00.000Z"
}
```

A ledger entry has `id`, `paymentId`, `type` (`charge` or `refund`), `amount` (negative for a refund),
`reference` and `createdAt`.

## Business rules

**Validation.** Amounts are whole numbers in the smallest unit of the currency, from 1 to 100000000. The
currency is `INR`, `USD` or `EUR`. `merchantId` is required. `description` is optional, with at most 200
characters.

**Status.** Every change that isn't listed answers `409` with `INVALID_STATE`.

| From | To |
|---|---|
| `pending` | `processing`, `cancelled` |
| `processing` | `succeeded`, `failed`, or back to `pending` when the gateway can't be reached |
| `succeeded` | `partially_refunded`, `refunded` |
| `partially_refunded` | `partially_refunded`, `refunded` |
| `failed`, `cancelled`, `refunded` | none |

- A payment is `processing` while the gateway is working on it. Requests to process or cancel it in that time
  are refused, and don't reach the gateway.
- If the result of a charge can't be stored, the request answers `500` and the payment stays `processing`
  without a ledger entry, for finance to check by hand. If a refund can't be stored, the payment stays as it
  was.

**Refunds.** The refunds of a payment never exceed its amount. Asking for more than is left answers `400`. Only
one refund per payment runs at a time; another one in that moment answers `409`. A declined or failed refund
changes nothing.

**Idempotency.**

- Repeating a request returns the first response, with the same status and body and the header
  `Idempotent-Replayed: true`, and has no other effect.
- Bodies are the same when their data is the same. The order of the fields doesn't matter.
- The same key with a different body answers `422` with `IDEMPOTENCY_KEY_REUSED`.
- Repeating a request while the first is still running answers `409` with `REQUEST_IN_PROGRESS`.
- Only successful responses are remembered. After an error, the same key can be used again.
- A key counts per URL and, for new payments, per merchant. It is remembered for 24 hours.

**Fees and balances.** The fee is 2.5% of the amount, rounded to the nearest unit, plus 300. It is never more
than the amount. `net` is the amount minus the fee. A merchant's balance per currency is everything paid, minus
refunds, minus the fee of each paid payment. Fees aren't returned when a payment is refunded.

`createApp` accepts a `gateway`, a `clock` and a `store`. The tests use them, so keep them working.

## Sample cases

[SAMPLE_CASES.md](SAMPLE_CASES.md) shows requests with their expected output. `npm run samples` runs them and shows the difference
between the expected and the received output.

## Running the project

Requires Node.js 20 or newer. Run these from this folder.

```bash
npm install
cp .env.example .env     # optional: only needed to change the port
npm start                # http://localhost:3004
```

```bash
npm test                 # everything
npm run samples          # the sample cases
npm run test:unit
npm run test:integration
npm run test:api
npx jest -t "part of a test name"
npm run lint
```

## What to submit

Suggested time: **75 minutes**.

- Resolve every bug report and complete every item under "Required changes". Some of the provided
  tests and sample cases fail today; all of them should pass when you are done.
- The tests and sample cases are examples, not the full specification. This document is the specification,
  and your work is assessed against all of it.
- You don't have to write tests. Leave the provided tests and `samples/` as they are.
- Keep what already works working, and keep the documented endpoints, status codes and the exports
  that the existing tests use.
- Leave your finished work in this folder. No build step or packaging is needed.
