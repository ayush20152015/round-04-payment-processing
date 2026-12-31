'use strict';

const { canTransition } = require('../../src/utils/paymentStatus');

describe('canTransition', () => {
  test('a pending payment can be processed or cancelled', () => {
    expect(canTransition('pending', 'processing')).toBe(true);
    expect(canTransition('pending', 'cancelled')).toBe(true);
  });

  test('a paid payment is refunded, not cancelled', () => {
    expect(canTransition('succeeded', 'refunded')).toBe(true);
    expect(canTransition('succeeded', 'cancelled')).toBe(false);
  });

  test('a cancelled payment is final', () => {
    expect(canTransition('cancelled', 'processing')).toBe(false);
  });
});
