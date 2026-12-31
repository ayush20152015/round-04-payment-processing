'use strict';

const { setup } = require('../helpers');

describe('processing', () => {
  test('an approved payment succeeds and is written to the ledger', async () => {
    const { api, createPaid } = setup();
    const payment = await createPaid();
    expect(payment).toMatchObject({ status: 'succeeded', amount: 10000, fee: 550, net: 9450 });
    const { body } = await api.get(`/api/payments/${payment.id}/transactions`);
    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({ type: 'charge', amount: 10000, reference: 'charge_ref' });
  });

  test('a declined payment fails with a reason and no ledger entry', async () => {
    const { api, gateway, createPaid } = setup();
    gateway.charge.mockResolvedValue({ approved: false, declineReason: 'insufficient_funds' });
    const payment = await createPaid();
    expect(payment).toMatchObject({ status: 'failed', failureReason: 'insufficient_funds' });
    expect((await api.get(`/api/payments/${payment.id}/transactions`)).body.data).toEqual([]);
  });

  test('two simultaneous requests charge the customer once', async () => {
    const { api, gateway, createPayment } = setup();
    const { id } = await createPayment();
    const responses = await Promise.all([api.post(`/api/payments/${id}/process`), api.post(`/api/payments/${id}/process`)]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(gateway.charge).toHaveBeenCalledTimes(1);
  });

  test('a payment can be processed again after the gateway was unreachable', async () => {
    const { api, gateway, createPayment } = setup();
    const { id } = await createPayment();
    gateway.charge.mockRejectedValueOnce(new Error('connect ETIMEDOUT'));
    const response = await api.post(`/api/payments/${id}/process`);
    expect(response.status).toBe(502);
    expect(response.body.error.code).toBe('GATEWAY_UNAVAILABLE');
    expect((await api.post(`/api/payments/${id}/process`)).body.status).toBe('succeeded');
  });
});

describe('refunds', () => {
  test('refunding everything closes the payment', async () => {
    const { post, createPaid } = setup();
    const { id } = await createPaid();
    const response = await post(`/api/payments/${id}/refund`, {});
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'refunded', refundedAmount: 10000 });
  });

  test('partial refunds cannot add up to more than the payment', async () => {
    const { post, createPaid } = setup();
    const { id } = await createPaid();
    expect((await post(`/api/payments/${id}/refund`, { amount: 6000 })).body.status).toBe('partially_refunded');
    expect((await post(`/api/payments/${id}/refund`, { amount: 6000 })).status).toBe(400);
  });

  test('a pending payment cannot be refunded', async () => {
    const { post, createPayment } = setup();
    const { id } = await createPayment();
    expect((await post(`/api/payments/${id}/refund`, {})).status).toBe(409);
  });

  test('the balance is what was paid minus refunds and fees', async () => {
    const { api, post, createPaid } = setup();
    const { id } = await createPaid();
    await createPaid({ amount: 20000 });
    await post(`/api/payments/${id}/refund`, { amount: 4000 });
    const { body } = await api.get('/api/merchants/shop_1/balance');
    expect(body).toEqual({ merchantId: 'shop_1', balances: { INR: 5450 + 19200 } });
  });
});
