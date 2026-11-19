# Testing

What makes a test worth keeping: what a good test is, where tests go, and the anti-patterns. `/seed implement`, `/seed fix` and `/seed review` load it; it prescribes no order of writing tests and code.

Read `CONTEXT.md` (if it exists) so test names and interface vocabulary match the domain language, and respect the ADRs in the area you touch.

## What a good test is

A good test verifies behavior through public interfaces, so it survives a refactor that rewrites the internals. It reads like a specification: "user can checkout with valid cart" names the capability. [Good and bad tests](#good-and-bad-tests) has examples; [When to mock](#when-to-mock) has the mocking rules.

## Seams — where tests go

A **seam** is the public boundary you test at, where you observe behavior without reaching inside. Tests live at seams, never against internals.

**Test only at pre-agreed seams.** Before writing any test, write down the seams under test and confirm them with the user; no test goes at an unconfirmed seam. Ask: "What's the public interface, and which seams should we test?" Agreeing them up front puts the effort on critical paths and complex logic rather than every edge case.

When the interface's shape is itself in question (module depth, where the seam belongs, what to expose), consult [codebase-design](codebase-design.md) for the vocabulary: module, interface, depth, seam, adapter, leverage, locality. It is a reference, not a session to run.

## Anti-patterns

- **Implementation-coupled**: mocks internal collaborators, tests private methods, or verifies through a side channel (querying the database instead of the interface). The tell: it breaks on a refactor that keeps behavior.
- **Tautological**: the assertion recomputes the expected value the way the code does (`expect(add(a, b)).toBe(a + b)`, a snapshot derived the same way, a constant asserted equal to itself), so it can never disagree with the code. Take expected values from an independent source of truth: a known-good literal, a worked example, the spec.
- **Untestable assertion**: cannot fail for the reason it names; it asserts on a mock it configured, catches the error it expects, or checks nothing after the call. Make it fail once on purpose before trusting it.

## Good and Bad Tests

### Good Tests

Test through real interfaces, not mocks of internal parts: behavior callers care about, public API only, WHAT not HOW, one logical assertion per test.

```typescript
// GOOD: Tests observable behavior
test('user can checkout with valid cart', async () => {
  const cart = createCart();
  cart.add(product);
  const result = await checkout(cart, paymentMethod);
  expect(result.status).toBe('confirmed');
});
```

### Bad Tests

Red flags: mocking internal collaborators, testing private methods, asserting on call counts or order, a name that describes HOW, verifying through external means instead of the interface.

```typescript
// BAD: Tests implementation details
test('checkout calls paymentService.process', async () => {
  const mockPayment = jest.mock(paymentService);
  await checkout(cart, payment);
  expect(mockPayment.process).toHaveBeenCalledWith(cart.total);
});
```

```typescript
// BAD: Bypasses interface to verify
test('createUser saves to database', async () => {
  await createUser({ name: 'Alice' });
  const row = await db.query('SELECT * FROM users WHERE name = ?', ['Alice']);
  expect(row).toBeDefined();
});

// GOOD: Verifies through interface
test('createUser makes user retrievable', async () => {
  const user = await createUser({ name: 'Alice' });
  const retrieved = await getUser(user.id);
  expect(retrieved.name).toBe('Alice');
});
```

```typescript
// BAD: Expected value is recomputed the way the code computes it
test('calculateTotal sums line items', () => {
  const items = [{ price: 10 }, { price: 5 }];
  const expected = items.reduce((sum, i) => sum + i.price, 0);
  expect(calculateTotal(items)).toBe(expected);
});

// GOOD: Expected value is an independent, known literal
test('calculateTotal sums line items', () => {
  expect(calculateTotal([{ price: 10 }, { price: 5 }])).toBe(15);
});
```

### Property-based tests

A **property-based test** states a rule that holds for every input; a generator throws hundreds of inputs at it and shrinks any failure to the smallest one that breaks the rule. Use one when you can state the rule without naming an output:

- **A parser and its printer**: `parse(print(x))` equals `x`. Readers of frontmatter, config loaders and serialisers are the common case.
- **An invariant**: a sort's output is ordered and a permutation of its input; a merge never loses a key; a normaliser applied twice changes nothing the second time.
- **A trusted reference**: the optimised function agrees with the slow obvious one.

Keep example tests for the cases you can name: the boundary, the reported bug. When a property finds a failure, add the shrunk input as an example test. Skip a property that recomputes the output the way the code does; it is the tautological test with more inputs.

## When to Mock

Mock at **system boundaries** only: external APIs (payment, email), databases (sometimes; prefer a test DB), time and randomness, the file system (sometimes). Never mock your own classes or modules, internal collaborators, or anything you control.

### Designing for Mockability

At system boundaries, design interfaces that are easy to mock.

**1. Use dependency injection**: pass external dependencies in rather than creating them inside.

```typescript
// Easy to mock
function processPayment(order, paymentClient) {
  return paymentClient.charge(order.total);
}

// Hard to mock
function processPayment(order) {
  const client = new StripeClient(process.env.STRIPE_KEY);
  return client.charge(order.total);
}
```

**2. Prefer SDK-style interfaces over generic fetchers**: one function per external operation, so each mock returns one shape, test setup needs no conditional logic, a test shows which endpoints it exercises, and each endpoint keeps its own types.

```typescript
// GOOD: Each function is independently mockable
const api = {
  getUser: (id) => fetch(`/users/${id}`),
  getOrders: (userId) => fetch(`/users/${userId}/orders`),
  createOrder: (data) => fetch('/orders', { method: 'POST', body: data }),
};

// BAD: Mocking requires conditional logic inside the mock
const api = {
  fetch: (endpoint, options) => fetch(endpoint, options),
};
```
