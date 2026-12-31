'use strict';

const { calculateFee } = require('../../src/utils/fees');

describe('calculateFee', () => {
  test('is 2.5% plus a fixed 300', () => {
    expect(calculateFee(10000)).toBe(550);
  });

  test('rounds the percentage to the nearest unit', () => {
    expect(calculateFee(10030)).toBe(551);
  });

  test('is never more than the payment', () => {
    expect(calculateFee(100)).toBe(100);
  });
});
