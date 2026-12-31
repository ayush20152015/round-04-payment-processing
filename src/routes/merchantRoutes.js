'use strict';

const { Router } = require('express');

module.exports = (paymentService) => {
  const router = Router();
  router.get('/:id/balance', (req, res) => {
    res.json(paymentService.balance(req.params.id));
  });
  return router;
};
