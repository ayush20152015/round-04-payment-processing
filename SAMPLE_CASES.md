# Sample cases

Each case starts with a freshly started service. Run them all, or one by its number:

```bash
npm run samples
npm run samples -- 3
```

A response can contain more fields than shown here. Names in angle brackets are values from an earlier response.

## 1. Create a payment

The fee is 2.5% of 10000 plus 300.

**Step 1. Input**

```http
POST /api/payments
Idempotency-Key: key-1

{ "merchantId": "shop_1", "amount": 10000, "currency": "INR" }
```

**Expected output**

```http
201

{ "amount": 10000, "fee": 550, "net": 9450, "status": "pending" }
```

## 2. The fee is never more than the amount

2.5% of 100 plus 300 would be more than 100.

**Step 1. Input**

```http
POST /api/payments
Idempotency-Key: key-1

{ "merchantId": "shop_1", "amount": 100, "currency": "INR" }
```

**Expected output**

```http
201

{ "amount": 100, "fee": 100, "net": 0 }
```

## 3. Repeating a request

The same key and body return the first payment again.

**Step 1. Input**

```http
POST /api/payments
Idempotency-Key: key-1

{ "merchantId": "shop_1", "amount": 10000, "currency": "INR" }
```

**Expected output**

```http
201
```

`<first>` is the `id` of this response.

**Step 2. Input**

```http
POST /api/payments
Idempotency-Key: key-1

{ "merchantId": "shop_1", "amount": 10000, "currency": "INR" }
```

**Expected output**

```http
201
idempotent-replayed: true

{ "id": "{{first } }" }
```

## 4. Processing twice at the same moment

Only one of the two requests may charge the customer.

**Step 1. Input**

```http
POST /api/payments
Idempotency-Key: key-1

{ "merchantId": "shop_1", "amount": 10000, "currency": "INR" }
```

**Expected output**

```http
201
```

`<id>` is the `id` of this response.

**Step 2. Input**, 2 times at the same moment

```http
POST /api/payments/<id>/process
```

**Expected output**

```http
200, 409   (in any order)
```

**Step 3. Input**

```http
GET /api/payments/<id>
```

**Expected output**

```http
200

{ "status": "succeeded" }
```

## 5. A declined payment is final

The simulated gateway declines amounts that end in 13.

**Step 1. Input**

```http
POST /api/payments
Idempotency-Key: key-1

{ "merchantId": "shop_1", "amount": 10013, "currency": "INR" }
```

**Expected output**

```http
201
```

`<id>` is the `id` of this response.

**Step 2. Input**

```http
POST /api/payments/<id>/process
```

**Expected output**

```http
200

{ "status": "failed", "failureReason": "insufficient_funds" }
```

**Step 3. Input**

```http
POST /api/payments/<id>/process
```

**Expected output**

```http
409

{ "error": { "code": "INVALID_STATE" } }
```

## 6. The balance covers all payments

10000 − 550 + 20000 − 800 = 28650.

**Step 1. Input**

```http
POST /api/payments
Idempotency-Key: key-1

{ "merchantId": "shop_1", "amount": 10000, "currency": "INR" }
```

**Expected output**

```http
201
```

`<one>` is the `id` of this response.

**Step 2. Input**

```http
POST /api/payments
Idempotency-Key: key-2

{ "merchantId": "shop_1", "amount": 20000, "currency": "INR" }
```

**Expected output**

```http
201
```

`<two>` is the `id` of this response.

**Step 3. Input**

```http
POST /api/payments/<one>/process
```

**Expected output**

```http
200
```

**Step 4. Input**

```http
POST /api/payments/<two>/process
```

**Expected output**

```http
200
```

**Step 5. Input**

```http
GET /api/merchants/shop_1/balance
```

**Expected output**

```http
200

{ "merchantId": "shop_1", "balances": { "INR": 28650 } }
```
