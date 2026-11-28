const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function listedDates(filters) {
  const db = { orders: [
    { date: '15/03/2022' },
    { date: '30/01/2022' },
    { date: '28/12/2021' }
  ] };
  return orders.list(db, filters).map(order => order.date);
}

test('default order is newest first across years', () => {
  assert.deepEqual(listedDates(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('from January 30 includes January 30 and March', () => {
  assert.deepEqual(listedDates({ from: '2022-01-30' }), ['15/03/2022', '30/01/2022']);
});

test('to March 15 includes March 15 and earlier orders', () => {
  assert.deepEqual(listedDates({ to: '2022-03-15' }), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('January 30 through March 15 includes both boundaries', () => {
  assert.deepEqual(listedDates({ from: '2022-01-30', to: '2022-03-15' }), ['15/03/2022', '30/01/2022']);
});

test('stored and picker dates produce the same year-first key', () => {
  const march = dates.normalizeDateKey('2022-03-15');
  assert.equal(march, '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), march);
  assert.equal(dates.normalizeDateKey(''), '');
  assert.ok(march > dates.normalizeDateKey('2021-12-28'));
});

function freshLedger() {
  return {
    customers: [{
      id: 1, name: 'Customer', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01
    }],
    nextSettlementId: 501,
    settlements: []
  };
}

function checkAccepted(amount, totalSettled, balance, entryAmount) {
  const db = freshLedger();
  const result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, totalSettled);
  assert.equal(db.customers[0].balance, balance);
  assert.equal(db.settlements.length, 1);
  assert.equal(db.settlements[0].amount, entryAmount);
  assert.equal(db.settlements[0].id, 501);
  assert.equal(db.nextSettlementId, 502);
}

test('invalid settlement inputs leave the account ready for a numeric-string payment', () => {
  const db = freshLedger();
  for (const input of ['abc', ' ', 'Infinity', Infinity, NaN, null, true, [500], {}]) {
    assert.equal(ledger.recordSettlement(db, 1, input).ok, false);
    assert.deepEqual(db, freshLedger());
  }
  const payment = ledger.recordSettlement(db, 1, '500');
  assert.equal(payment.customer.balance, 732.01);
  assert.equal(payment.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: numeric 500 reduces the balance', () => {
  checkAccepted(500, 1700, 732.01, 500);
});

test('string 500 records a numeric payment and reduces the balance', () => {
  checkAccepted('500', 1700, 732.01, 500);
});

for (const amount of [0, -500]) {
  test(`CURRENT BEHAVIOUR: rejects ${amount} without changing the ledger`, () => {
    const db = freshLedger();
    assert.deepEqual(ledger.recordSettlement(db, 1, amount), {
      ok: false, error: 'Settlement amount must be greater than zero'
    });
    assert.deepEqual(db, freshLedger());
  });
}

test('non-numeric text is rejected before the ledger changes', () => {
  const db = freshLedger();
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.deepEqual(db, freshLedger());
});
