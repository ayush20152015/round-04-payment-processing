'use strict';

const wait = (milliseconds) => new Promise((resolve) => { setTimeout(resolve, milliseconds); });

/** Stands in for a card network. Amounts ending in 13 are declined. */
module.exports = function createSimulatedGateway({ delay = 50 } = {}) {
  let sequence = 0;
  const reference = (prefix) => {
    sequence += 1;
    return `${prefix}_${sequence}`;
  };
  return {
    async charge(payment) {
      await wait(delay);
      if (payment.amount % 100 === 13) return { approved: false, declineReason: 'insufficient_funds' };
      return { approved: true, reference: reference('charge') };
    },

    async refund() {
      await wait(delay);
      return { approved: true, reference: reference('refund') };
    },
  };
};
