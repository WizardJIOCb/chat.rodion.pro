# Telechat

Telegram-style chat demo on plain JavaScript, Node.js, and PostgreSQL.

## Features

- Registration and login with HTTP-only session cookies.
- User search and direct chats.
- Group chat creation.
- Text messages with optimistic UI updates.
- Reply references.
- File/image attachments stored as message payload data URLs.
- Persistent quick reactions.
- Light polling for active chat updates.
- Light and dark themes.

## Requirements

- Node.js 20+.
- Docker with Compose for local PostgreSQL, or your own PostgreSQL database.
- `psql` available in `PATH`; the server uses it for database access.

## Local Run

```bash
npm run db:up
npm run build
npm run server
```

Open `http://127.0.0.1:5173/`.

The default database URL is:

```text
postgres://chat:chat@127.0.0.1:55434/chat
```

Override it with `DATABASE_URL` when needed:

```bash
DATABASE_URL=postgres://user:pass@host:5432/db npm run server
```

## Scripts

- `npm run assets` regenerates local demo images.
- `npm run build` creates `dist/`.
- `npm run smoke` checks the static build output.
- `npm run test:api` runs an end-to-end API smoke test against local PostgreSQL.
- `npm run db:up` starts local PostgreSQL.
- `npm run db:down` stops local PostgreSQL.
- `npm run server` serves `dist/` and `/api/*`.

## API Smoke

Start PostgreSQL first:

```bash
npm run db:up
npm run test:api
```

The API smoke test starts the Node server on a random local port, registers two users, creates a direct chat, sends messages with an attachment and reply, toggles a reaction, and creates a group chat.

## Notes

Attachments are currently persisted as JSON data URLs in PostgreSQL. This is simple for a demo, but production should move binary files to object storage or a dedicated upload service.

Session cookies are HTTP-only. The server adds the `Secure` attribute automatically for HTTPS requests, including deployments behind a proxy that sends `X-Forwarded-Proto: https`. Set `SESSION_COOKIE_SECURE=1` to force secure cookies or `SESSION_COOKIE_SECURE=0` to force plain HTTP-compatible cookies.
