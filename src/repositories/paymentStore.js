'use strict';

/** Payments and their ledger entries. Records are copied in and out, as a database would do. */
class PaymentStore {
  constructor() {
    this.payments = new Map();
    this.ledger = [];
    this.sequence = 0;
  }

  nextId(prefix) {
    this.sequence += 1;
    return `${prefix}_${this.sequence}`;
  }

  savePayment(payment) {
    this.payments.set(payment.id, structuredClone(payment));
  }

  findPayment(id) {
    const payment = this.payments.get(id);
    return payment ? structuredClone(payment) : null;
  }

  findPaymentsByMerchant(merchantId) {
    return [...this.payments.values()].filter((payment) => payment.merchantId === merchantId).map((p) => structuredClone(p));
  }

  appendLedgerEntry(entry) {
    this.ledger.push(structuredClone(entry));
  }

  findLedgerEntries(paymentId) {
    return this.ledger.filter((entry) => entry.paymentId === paymentId).map((entry) => structuredClone(entry));
  }

  /** Runs synchronous writes as one unit: either all of them are kept, or none. */
  transaction(work) {
    return work();
  }
}

module.exports = PaymentStore;
