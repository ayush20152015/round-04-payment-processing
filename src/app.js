'use strict';

const express = require('express');
const PaymentStore = require('./repositories/paymentStore');
const IdempotencyStore = require('./repositories/idempotencyStore');
const PaymentService = require('./services/paymentService');
const createSimulatedGateway = require('./services/simulatedGateway');
const createIdempotency = require('./middleware/idempotency');
const createPaymentRoutes = require('./routes/paymentRoutes');
const createMerchantRoutes = require('./routes/merchantRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

/**
 * gateway: { charge(payment), refund(payment, amount) }, both async. They resolve to
 *   { approved: boolean, reference?, declineReason? } and reject when the gateway cannot be reached.
 * clock: { now() } in milliseconds.
 */
function createApp({ gateway = createSimulatedGateway(), clock = Date, store = new PaymentStore() } = {}) {
  const paymentService = new PaymentService({ store, gateway, clock });
  const idempotency = createIdempotency(new IdempotencyStore(clock));

  const app = express();
  app.use(express.json());
  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/payments', createPaymentRoutes(paymentService, idempotency));
  app.use('/api/merchants', createMerchantRoutes(paymentService));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
