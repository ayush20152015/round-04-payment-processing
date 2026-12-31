'use strict';

const TRANSITIONS = {
  pending: ['processing', 'cancelled'],
  processing: ['succeeded', 'failed', 'pending', 'cancelled'],
  succeeded: ['partially_refunded', 'refunded', 'cancelled'],
  partially_refunded: ['partially_refunded', 'refunded'],
  failed: ['processing'],
  cancelled: [],
  refunded: [],
};

function canTransition(from, to) {
  return TRANSITIONS[from].includes(to);
}

module.exports = { canTransition };
