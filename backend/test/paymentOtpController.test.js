const test = require('node:test');
const assert = require('node:assert/strict');

const { resolvePaymentOwner } = require('../src/controllers/paymentOtpController');

test('payment publication stays bound to the account that initiated it', () => {
  assert.deepEqual(
    resolvePaymentOwner({ phone: '0788123456' }, { user_id: 21 }, { id: 21, phone: '0788123456' }),
    { userId: 21 }
  );

  assert.deepEqual(
    resolvePaymentOwner({ phone: '0788123456' }, { user_id: 21 }, { id: 22, phone: '0788123456' }),
    { error: 'Sign in to the account that started this payment' }
  );
});

test('legacy payments can only be claimed by an account with the payer phone', () => {
  assert.deepEqual(
    resolvePaymentOwner({ phone: '0788123456' }, {}, { id: 21, phone: '0788123456' }),
    { userId: 21 }
  );

  assert.deepEqual(
    resolvePaymentOwner({ phone: '0788123456' }, {}, { id: 22, phone: '0788999999' }),
    { error: 'Sign in with the account that matches the payment phone number' }
  );
});

test('guest payment remains eligible for phone OTP completion', () => {
  assert.deepEqual(
    resolvePaymentOwner({ phone: '0788123456' }, {}, null),
    { userId: null }
  );
});
