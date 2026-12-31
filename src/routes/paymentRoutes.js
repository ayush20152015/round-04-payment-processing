'use strict';

const { Router } = require('express');
const createPaymentController = require('../controllers/paymentController');

module.exports = (paymentService, idempotency) => {
  const router = Router();
  const controller = createPaymentController(paymentService);
  router.post('/', idempotency, controller.create);
  router.get('/:id', controller.get);
  router.post('/:id/process', controller.process);
  router.post('/:id/cancel', controller.cancel);
  router.post('/:id/refund', idempotency, controller.refund);
  router.get('/:id/transactions', controller.transactions);
  return router;
};
