'use strict';

const { badRequest } = require('./errors');

const CURRENCIES = ['INR', 'USD', 'EUR'];
const MAX_AMOUNT = 100000000;

function validateAmount(amount) {
  if (!amount || amount < 0 || amount > MAX_AMOUNT) {
    throw badRequest(`amount must be a whole number from 1 to ${MAX_AMOUNT}`);
  }
  return amount;
}

function validatePayment({ merchantId, amount, currency, description = '' } = {}) {
  if (typeof merchantId !== 'string' || merchantId.trim() === '') throw badRequest('merchantId is required');
  validateAmount(amount);
  if (!currency) throw badRequest(`currency must be one of ${CURRENCIES.join(', ')}`);
  if (typeof description !== 'string' || description.length > 200) {
    throw badRequest('description must be text with at most 200 characters');
  }
  return { merchantId, amount, currency, description };
}

module.exports = { validateAmount, validatePayment };
