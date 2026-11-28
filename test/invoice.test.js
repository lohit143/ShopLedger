const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Checkout stores the HSN on each line and leaves gstRate absent.
test('invoice matches checkout for mixed GST slabs with a capped coupon', () => {
  const order = {
    coupon: 'SAVE10', items: [
      { name: 'Rice', hsn: '1006', price: 500, qty: 2 },
      { name: 'Butter', hsn: '0405', price: 250, qty: 4 }
    ]
  };
  const expected = {
    checkout: { discount: 150, tax: 157.25, total: 2007.25 },
    invoice: { subtotal: 2000, discount: 150, tax: 157.25, cgst: 78.63, sgst: 78.62, total: 2007.25 },
    rates: [5, 12], lineTaxes: [46.25, 111]
  };
  checkOrder(order, expected);

  // Model a later reprint after the coupon used at checkout has expired.
  const saved = { ...order, ...expected.checkout, subtotal: 2000, coupon: 'DIWALI20' };
  const { rows, ...figures } = invoice.computeInvoiceFigures(saved);
  assert.deepEqual(figures, expected.invoice);
  assert.deepEqual(rows.map(row => row.lineTax), expected.lineTaxes);
});

function checkOrder(order, expected) {
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  assert.deepEqual(
    { discount: billed.discount, tax: billed.tax, total: billed.total },
    expected.checkout
  );
  const { rows, ...figures } = printed;
  assert.deepEqual(figures, expected.invoice);
  assert.deepEqual(rows.map(row => row.gstPercent), expected.rates);
  assert.deepEqual(rows.map(row => row.lineTax), expected.lineTaxes);
}

test('#1001 prints the 5% and 12% HSN slabs', () => {
  checkOrder({
    id: 1001, coupon: '', items: [
      { name: 'Dal', hsn: '0713', price: 165, qty: 2 },
      { name: 'Butter', hsn: '0405', price: 260, qty: 1 }
    ]
  }, {
    checkout: { discount: 0, tax: 47.70, total: 637.70 },
    invoice: { subtotal: 590, discount: 0, tax: 47.70, cgst: 23.85, sgst: 23.85, total: 637.70 },
    rates: [5, 12], lineTaxes: [16.50, 31.20]
  });
});

test('#1002 applies SAVE10 before GST', () => {
  checkOrder({
    id: 1002, coupon: 'SAVE10', items: [
      { name: 'Rice', hsn: '1006', price: 640, qty: 1 },
      { name: 'Sunflower oil', hsn: '1512', price: 190, qty: 2 }
    ]
  }, {
    checkout: { discount: 102, tax: 45.90, total: 963.90 },
    invoice: { subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90 },
    rates: [5, 5], lineTaxes: [28.80, 17.10]
  });
});

test('#1004 caps SAVE10 at 150 before GST', () => {
  checkOrder({
    id: 1004, coupon: 'SAVE10', items: [
      { name: 'Groundnut oil', hsn: '1508', price: 1120, qty: 2 }
    ]
  }, {
    checkout: { discount: 150, tax: 104.50, total: 2194.50 },
    invoice: { subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50 },
    rates: [5], lineTaxes: [104.50]
  });
});

test('CURRENT BEHAVIOUR: #1008 matches checkout at 18% without a coupon', () => {
  checkOrder({
    id: 1008, coupon: '', items: [
      { name: 'Tea', hsn: '0902', price: 140, qty: 1 },
      { name: 'Sherbet', hsn: '2106', price: 180, qty: 2 }
    ]
  }, {
    checkout: { discount: 0, tax: 90, total: 590 },
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    rates: [18, 18], lineTaxes: [25.20, 64.80]
  });
});
