'use strict';

const asyncHandler = require('../utils/asyncHandler');

module.exports = (paymentService) => ({
  create(req, res) {
    res.status(201).json(paymentService.create(req.body));
  },

  get(req, res) {
    res.json(paymentService.get(req.params.id));
  },

  process: asyncHandler(async (req, res) => {
    res.json(await paymentService.process(req.params.id));
  }),

  cancel(req, res) {
    res.json(paymentService.cancel(req.params.id));
  },

  refund: asyncHandler(async (req, res) => {
    res.json(await paymentService.refund(req.params.id, req.body.amount));
  }),

  transactions(req, res) {
    res.json({ data: paymentService.transactions(req.params.id) });
  },
});
