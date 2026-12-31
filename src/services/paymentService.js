'use strict';

const { AppError, badRequest, conflict, notFound } = require('../utils/errors');
const { calculateFee } = require('../utils/fees');
const { canTransition } = require('../utils/paymentStatus');
const { validateAmount, validatePayment } = require('../utils/validators');

const gatewayError = () => new AppError(502, 'GATEWAY_UNAVAILABLE', 'The payment gateway could not be reached. Try again.');

class PaymentService {
  constructor({ store, gateway, clock }) {
    this.store = store;
    this.gateway = gateway;
    this.clock = clock;
  }

  timestamp() {
    return new Date(this.clock.now()).toISOString();
  }

  create(input) {
    const fields = validatePayment(input);
    const fee = calculateFee(fields.amount);
    const payment = {
      id: this.store.nextId('pay'),
      ...fields,
      fee,
      net: fields.amount - fee,
      refundedAmount: 0,
      status: 'pending',
      failureReason: null,
      createdAt: this.timestamp(),
      updatedAt: this.timestamp(),
    };
    this.store.savePayment(payment);
    return payment;
  }

  get(id) {
    const payment = this.store.findPayment(id);
    if (!payment) throw notFound(`Payment ${id} does not exist`);
    return payment;
  }

  /** Moves a payment to a new status, together with any other changes and a ledger entry. */
  transition(payment, status, { changes = {}, entry } = {}) {
    if (!canTransition(payment.status, status)) {
      throw conflict(`A ${payment.status} payment cannot become ${status}`, 'INVALID_STATE');
    }
    const updated = { ...payment, ...changes, status, updatedAt: this.timestamp() };
    this.store.transaction(() => {
      this.store.savePayment(updated);
      if (entry) {
        this.store.appendLedgerEntry({
          id: this.store.nextId('txn'), paymentId: payment.id, createdAt: this.timestamp(), ...entry,
        });
      }
    });
    return updated;
  }

  async process(id) {
    const payment = this.get(id);
    if (!canTransition(payment.status, 'processing')) {
      throw conflict(`A ${payment.status} payment cannot be processed`, 'INVALID_STATE');
    }
    const result = await this.gateway.charge(payment);
    const processing = this.transition(payment, 'processing');
    if (!result.approved) {
      return this.transition(processing, 'failed', { changes: { failureReason: result.declineReason } });
    }
    return this.transition(processing, 'succeeded', {
      entry: { type: 'charge', amount: processing.amount, reference: result.reference },
    });
  }

  cancel(id) {
    return this.transition(this.get(id), 'cancelled');
  }

  /** Refunds `requested`, or everything that is left when no amount is given. */
  async refund(id, requested) {
    const payment = this.get(id);
    if (!canTransition(payment.status, 'refunded')) {
      throw conflict(`A ${payment.status} payment cannot be refunded`, 'INVALID_STATE');
    }
    const refundable = payment.amount;
    const amount = requested === undefined ? refundable : validateAmount(requested);
    if (amount > refundable) throw badRequest(`At most ${refundable} can still be refunded`);

    const result = await this.gateway.refund(payment, amount).catch(() => { throw gatewayError(); });
    if (!result.approved) throw new AppError(402, 'REFUND_DECLINED', 'The gateway declined the refund');
    const refundedAmount = amount;
    const status = refundedAmount === payment.amount ? 'refunded' : 'partially_refunded';
    return this.transition(payment, status, {
      changes: { refundedAmount },
      entry: { type: 'refund', amount: -amount, reference: result.reference },
    });
  }

  transactions(id) {
    this.get(id);
    return this.store.findLedgerEntries(id);
  }

  /** What the merchant is owed per currency. Fees are kept when a payment is refunded. */
  balance(merchantId) {
    const balances = {};
    for (const payment of this.store.findPaymentsByMerchant(merchantId)) {
      const entries = this.store.findLedgerEntries(payment.id);
      if (entries.length === 0) continue;
      const settled = entries.reduce((sum, entry) => sum + entry.amount, 0) - payment.fee;
      balances[payment.currency] = settled;
    }
    return { merchantId, balances };
  }
}

module.exports = PaymentService;
