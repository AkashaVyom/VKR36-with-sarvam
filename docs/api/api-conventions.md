# VKR36 — API Conventions

## Success Envelope
```json
{
  "success": true,
  "data": {},
  "request_id": "uuid-or-client-request-id"
}
```

## Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed"
  },
  "request_id": "uuid-or-client-request-id"
}
```

- Preserves standard HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`, `503`).
- Propagates `X-Request-ID` on every response.
- Never returns stack traces, SQL, or credentials in error responses.

