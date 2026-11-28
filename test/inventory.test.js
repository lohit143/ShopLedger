const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'DAL', name: 'Dal', hsn: '0713', price: 165, stock, reserved };
}

function orderLine({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

test('split lines can exhaust sellable stock and cancellation restores it exactly once', () => {
  const item = product(5, 2);
  const items = [orderLine(item, 2), orderLine(item, 1)];
  const db = { products: [item], orders: [{ id: 101, status: 'pending', items }] };
  assert.equal(inventory.check(db.products, [orderLine(item, 2), orderLine(item, 2)]).ok, false);
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.equal(item.stock, 2);
  assert.equal(orders.cancel(db, 101).ok, true);
  assert.equal(item.stock, 5);
  assert.equal(orders.cancel(db, 101).ok, false);
  assert.equal(item.stock, 5);
  assert.equal(item.reserved, 2);
});

for (const [qty, accepted] of [[1, true], [2, false], [0, true]]) {
  test(`CURRENT BEHAVIOUR: check ${accepted ? 'accepts' : 'rejects'} qty ${qty} with one sellable unit`, () => {
    const item = product(1, 0);
    assert.equal(inventory.check([item], [orderLine(item, qty)]).ok, accepted);
  });
}

test('four in stock with three reserved allows a sale of one', () => {
  const item = product(4, 3);
  assert.equal(inventory.getSellableStock(item), 1);
  assert.equal(inventory.check([item], [orderLine(item, 1)]).ok, true);
});

test('cancelling a pending order restores physical stock', () => {
  const item = product(7, 3);
  const db = { products: [item], orders: [] };
  const items = [orderLine(item, 2)];
  const stockState = () => ({ stock: item.stock, reserved: item.reserved });

  assert.deepEqual(stockState(), { stock: 7, reserved: 3 });
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.deepEqual(stockState(), { stock: 5, reserved: 3 });

  db.orders.push({ id: 101, status: 'pending', paymentMode: 'cash', items });
  assert.equal(orders.cancel(db, 101).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(stockState(), { stock: 7, reserved: 3 });
});
