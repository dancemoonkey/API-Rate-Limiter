# API-Rate-Limiter

Simple learning project for API rate limiting using Express and fixed-window counters.

## Run

```bash
npm install
npm start
```

## Endpoints

- `GET /notes`
- `POST /notes` with JSON body `{ "text": "..." }`

All `/notes` requests require header `X-User-Id`.

## Rate limit behavior

- Policy: `10 requests / minute / user`
- Over limit response: `429 Too Many Requests`
- Headers returned:
  - `X-RateLimit-Limit`
  - `X-RateLimit-Remaining`
  - `X-RateLimit-Reset`
  - `Retry-After` (only when limited)

## Quick test

```bash
for i in {1..12}; do
  curl -s -o /dev/null -w "req $i -> %{http_code}\n" \
    -H "X-User-Id: alice" \
    http://localhost:3000/notes
done
```

## Automated tests

```bash
npm test
```

The test suite verifies header validation, note CRUD behavior, and per-user rate limiting.
