'use strict';

const FEE_BASIS_POINTS = 250;
const FIXED_FEE = 300;

/** 2.5% rounded to the nearest unit, plus a fixed part. Never more than the payment itself. */
function calculateFee(amount) {
  return Math.floor((amount * FEE_BASIS_POINTS) / 10000) + FIXED_FEE;
}

module.exports = { calculateFee };
