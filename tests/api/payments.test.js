'use strict';

const { setup } = require('../helpers');

const order = { merchantId: 'shop_1', amount: 10000, currency: 'INR', description: 'Order 77' };

describe('POST /api/payments', () => {
  test('creates a pending payment', async () => {
    const response = await setup().post('/api/payments', order);
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ ...order, status: 'pending', refundedAmount: 0 });
  });

  test('needs an idempotency key', async () => {
    expect((await setup().api.post('/api/payments').send(order)).status).toBe(400);
  });

  test('repeating a request returns the first payment', async () => {
    const { post } = setup();
    const first = await post('/api/payments', order, 'order-77');
    const second = await post('/api/payments', order, 'order-77');
    expect(second.status).toBe(201);
    expect(second.body).toEqual(first.body);
    expect(second.headers['idempotent-replayed']).toBe('true');
  });

  test('refuses a key that was used for something else', async () => {
    const { post } = setup();
    await post('/api/payments', order, 'order-77');
    const response = await post('/api/payments', { ...order, amount: 500 }, 'order-77');
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  test('refuses a fractional amount', async () => {
    const response = await setup().post('/api/payments', { ...order, amount: 99.5 });
    expect(response.status).toBe(400);
  });
});

describe('payment status', () => {
  test('a pending payment can be cancelled once', async () => {
    const { api, createPayment } = setup();
    const { id } = await createPayment();
    expect((await api.post(`/api/payments/${id}/cancel`)).body.status).toBe('cancelled');
    expect((await api.post(`/api/payments/${id}/cancel`)).status).toBe(409);
  });

  test('a paid payment cannot be cancelled', async () => {
    const { api, createPaid } = setup();
    const { id } = await createPaid();
    const response = await api.post(`/api/payments/${id}/cancel`);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('INVALID_STATE');
  });

  test('an unknown payment answers 404', async () => {
    expect((await setup().api.get('/api/payments/pay_404')).status).toBe(404);
  });
});
