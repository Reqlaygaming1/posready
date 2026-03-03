# API Errors (v22)

All backend endpoints return JSON.

## Success
```json
{ "ok": true, "...": "..." }
```

## Error
```json
{
  "ok": false,
  "code": "VALIDATION_ERROR | NOT_FOUND | CONFLICT | INTERNAL_ERROR",
  "message": "Human readable summary",
  "details": { "issues": [...] }
}
```

### Codes
- `VALIDATION_ERROR` (400) — bad input
- `NOT_FOUND` (404) — missing resource
- `CONFLICT` (409) — state conflict (future use)
- `INTERNAL_ERROR` (500) — unexpected error

### Validation details (Zod)
`details.issues` is an array of issues with `path`, `message`, etc.
