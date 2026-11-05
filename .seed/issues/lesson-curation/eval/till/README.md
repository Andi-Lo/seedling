# till

Prices a shopping cart for the shop's checkout: the subtotal, the discount codes a customer enters, and the receipt.

## Usage

```js
import { subtotalCents } from './src/cart.mjs';

subtotalCents([{ sku: 'tea', unitCents: 450, quantity: 2 }]); // 900
```

Every amount is an integer number of cents.

## Development

`npm test` runs the suite with Node's built-in test runner. Work is tracked under `.seed/issues/`.
