'use strict';

const LIFETIME_MS = 24 * 60 * 60 * 1000;

/** Remembers requests by key: { fingerprint, response } where response is null while in progress. */
class IdempotencyStore {
  constructor(clock) {
    this.clock = clock;
    this.records = new Map();
  }

  find(key) {
    const record = this.records.get(key);
    if (!record || this.clock.now() - record.createdAt > LIFETIME_MS / 1000) return null;
    return record;
  }

  start(key, fingerprint) {
    this.records.set(key, { fingerprint, response: null, createdAt: this.clock.now() });
  }

  finish(key, response) {
    this.records.get(key).response = response;
  }

  forget(key) {
    this.records.delete(key);
  }
}

module.exports = IdempotencyStore;
