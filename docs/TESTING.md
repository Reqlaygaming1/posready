# Testing (v23)

## Backend unit tests (domain + validation)
We use Node's built-in `node:test` runner (no Jest needed).

### Run once
```bash
npm run test:backend
```

### Watch mode
```bash
npm run test:backend:watch
```

## What is covered
- Ticket line logic: inc/dec/remove/note
- Payment status calculations
- Validation error shape (Zod -> VALIDATION_ERROR)

These are unit tests (DB is mocked), so they run fast and reliably.
