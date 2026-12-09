import assert from "node:assert/strict";
import test from "node:test";
import {
  derivePlayerosAuthPassword,
  getPinLimitKeys,
  isFourDigitPin,
} from "../lib/playeros-pin.ts";

const pepper = "test-only-pepper-that-is-not-used-outside-this-file";

test("accepts exactly four numeric characters and preserves leading zeroes", () => {
  assert.equal(isFourDigitPin("0047"), true);
  assert.equal(isFourDigitPin("0000"), true);
  assert.equal(isFourDigitPin("047"), false);
  assert.equal(isFourDigitPin("00470"), false);
  assert.equal(isFourDigitPin("0a47"), false);
  assert.equal(isFourDigitPin(47), false);
});

test("derives a long Auth password scoped to a user and PIN", () => {
  const first = derivePlayerosAuthPassword("user-47", "0047", pepper);
  assert.equal(first.length > 40, true);
  assert.equal(first, derivePlayerosAuthPassword("user-47", "0047", pepper));
  assert.notEqual(first, derivePlayerosAuthPassword("user-48", "0047", pepper));
  assert.notEqual(first, derivePlayerosAuthPassword("user-47", "1047", pepper));
});

test("rate-limit keys are stable, scoped, and stored as hashes", () => {
  const keys = getPinLimitKeys("user-47", "192.0.2.10", pepper, true);
  assert.match(keys.accountKey, /^[0-9a-f]{64}$/);
  assert.match(keys.ipKey, /^[0-9a-f]{64}$/);
  assert.equal(keys.accountKey, getPinLimitKeys("user-47", "192.0.2.10", pepper, true).accountKey);
  assert.notEqual(keys.accountKey, keys.ipKey);
  assert.notEqual(keys.accountKey, getPinLimitKeys("user-48", "192.0.2.10", pepper, true).accountKey);
});
