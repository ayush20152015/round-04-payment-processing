'use strict';

const request = require('supertest');
const { createApp } = require('../src/app');
const PaymentStore = require('../src/repositories/paymentStore');

/** A gateway that approves everything and records its calls. Replace a method to change that. */
function createGateway() {
  return {
    charge: jest.fn(async () => ({ approved: true, reference: 'charge_ref' })),
    refund: jest.fn(async () => ({ approved: true, reference: 'refund_ref' })),
  };
}

function setup() {
  const gateway = createGateway();
  const store = new PaymentStore();
  const clock = { time: Date.parse('2025-03-01T09:00:00.000Z'), now() { return this.time; } };
  const api = request(createApp({ gateway, store, clock }));
  let keys = 0;

  const post = (path, body, key) => {
    keys += 1;
    return api.post(path).set('Idempotency-Key', key || `auto-${keys}`).send(body);
  };
  const createPayment = async (fields) =>
    (await post('/api/payments', { merchantId: 'shop_1', amount: 10000, currency: 'INR', ...fields })).body;
  const createPaid = async (fields) => {
    const { id } = await createPayment(fields);
    return (await api.post(`/api/payments/${id}/process`)).body;
  };
  return { api, post, gateway, store, clock, createPayment, createPaid };
}

module.exports = { setup };
