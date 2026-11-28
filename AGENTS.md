# ShopLedger

## Stack

Node.js with CommonJS, Express 4 and body-parser. Express serves the HTML, CSS and browser JavaScript in `public/`. The app stores its records in `data/db.json`.

## Module map

- `routes/customers.js` lists Khata accounts and recent settlements and records repayments.
- `routes/orders.js` handles order creation, listing, lookup and cancellation.
- `routes/products.js` serves the product catalog and active coupons.
- `routes/reports.js` serves the dashboard, GST reconciliation, cart pricing preview and admin data export.
- `lib/coupons.js` normalizes and validates coupon codes and calculates discounts.
- `lib/dates.js` generates today's date, normalizes date keys and determines the fiscal year.
- `lib/inventory.js` finds products, checks sellable stock, updates inventory and summarizes stock levels.
- `lib/invoice.js` computes printable invoice figures and renders the invoice as HTML.
- `lib/ledger.js` calculates customer balances, applies and reverses Khata charges and records settlements.
- `lib/orders.js` assigns order IDs, appends orders and handles lookup, filtering and cancellation.
- `lib/pricing.js` allocates the cart discount across lines and calculates checkout GST and totals.
- `lib/reports.js` summarizes sales, stock and receivables and compares invoice figures with saved orders.
- `lib/store.js` reads and writes the JSON database and appends audit entries.
- `lib/tax.js` resolves item GST rates and splits tax into CGST and SGST.

## Commands

- Start the app from the repo root with `node server.js` or `npm start`.
- Run tests from the repo root with `node --test`. The repo currently contains no test files, and the `npm test` script is a placeholder that exits with an error.

## Rules

1. Write characterization tests before changing behaviour.
2. Change only the modules covered by the ticket.
3. Use in-memory data for tests. Tests must never read or write `data/db.json`.
4. Add no dependencies.
5. Make the smallest fix that works.

## Current ticket

The printable invoice total and GST breakdown can differ from what the customer was billed. Checkout applies GST to discounted line values using HSN slabs. The invoice calculates GST on undiscounted lines and uses the default rate when checkout lines lack `gstRate`.

Limit the fix to `lib/invoice.js`. Change `lib/tax.js` only if the fix requires it.
