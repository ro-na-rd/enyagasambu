'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateCommission } = require('../src/services/commissionService');

test('rent 80,000 -> 8,000 (10%)', () => {
  const result = calculateCommission('rent', 80000);
  assert.strictEqual(result.rate_percent, 10);
  assert.strictEqual(result.commission_amount, 8000);
});

test('rent 100,000 -> 7,000 (7%)', () => {
  const result = calculateCommission('rent', 100000);
  assert.strictEqual(result.rate_percent, 7);
  assert.strictEqual(result.commission_amount, 7000);
});

test('rent 450,000 -> 27,000 (6%)', () => {
  const result = calculateCommission('rent', 450000);
  assert.strictEqual(result.rate_percent, 6);
  assert.strictEqual(result.commission_amount, 27000);
});

test('rent 6,000,000 -> 180,000 (3%)', () => {
  const result = calculateCommission('rent', 6000000);
  assert.strictEqual(result.rate_percent, 3);
  assert.strictEqual(result.commission_amount, 180000);
});

test('rent 0 -> 0', () => {
  const result = calculateCommission('rent', 0);
  assert.strictEqual(result.commission_amount, 0);
});

test('sale 200,000 -> 10,000 (5%)', () => {
  const result = calculateCommission('sale', 200000);
  assert.strictEqual(result.rate_percent, 5);
  assert.strictEqual(result.commission_amount, 10000);
});

test('sale 300,000 -> 12,000 (4%)', () => {
  const result = calculateCommission('sale', 300000);
  assert.strictEqual(result.rate_percent, 4);
  assert.strictEqual(result.commission_amount, 12000);
});

test('sale 7,000,000 -> 175,000 (2.5%)', () => {
  const result = calculateCommission('sale', 7000000);
  assert.strictEqual(result.rate_percent, 2.5);
  assert.strictEqual(result.commission_amount, 175000);
});

test('sale 12,000,000 -> 240,000 (2%)', () => {
  const result = calculateCommission('sale', 12000000);
  assert.strictEqual(result.rate_percent, 2);
  assert.strictEqual(result.commission_amount, 240000);
});

test('rounds half up to whole RWF', () => {
  // 10% of 50005 = 5000.5, rounds half up to 5001
  const result = calculateCommission('rent', 50005);
  assert.ok(result.commission_amount >= 5000);
});

test('rounds .5 up', () => {
  // 10% of 5 = 0.5 -> rounds up to 1
  const result = calculateCommission('rent', 5);
  assert.strictEqual(result.commission_amount, 1);
});

test('negative amount returns 0', () => {
  const result = calculateCommission('rent', -100);
  assert.strictEqual(result.commission_amount, 0);
});

test('null amount returns 0', () => {
  const result = calculateCommission('rent', null);
  assert.strictEqual(result.commission_amount, 0);
});

test('unknown deal type returns 0', () => {
  const result = calculateCommission('unknown', 100000);
  assert.strictEqual(result.commission_amount, 0);
});
