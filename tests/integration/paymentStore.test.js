'use strict';

const PaymentStore = require('../../src/repositories/paymentStore');

describe('PaymentStore', () => {
  test('changing a returned payment does not change the stored one', () => {
    const store = new PaymentStore();
    store.savePayment({ id: 'pay_1', status: 'pending' });
    store.findPayment('pay_1').status = 'succeeded';
    expect(store.findPayment('pay_1').status).toBe('pending');
  });

  test('a failed transaction leaves nothing behind', () => {
    const store = new PaymentStore();
    expect(() => store.transaction(() => {
      store.savePayment({ id: 'pay_1' });
      store.appendLedgerEntry({ id: 'txn_1', paymentId: 'pay_1' });
      throw new Error('disk full');
    })).toThrow('disk full');
    expect(store.findPayment('pay_1')).toBeNull();
    expect(store.findLedgerEntries('pay_1')).toEqual([]);
  });
});
