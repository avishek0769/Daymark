# Daymark

A private, single-owner daily journal for focused work, routines, and reflection.

## Run locally

Requirements: Node.js 20 or newer and a MongoDB connection.

1. Install dependencies with `pnpm install`.
2. Copy `.env.example` to `.env` and set `MONGODB_URI` and a long random `JWT_SECRET`.
3. Run `pnpm dev`.
4. Open `http://localhost:5173` and create the account. The first account is the only account the server will register.

The Express API runs on port 4000. Vite forwards `/api` requests to it during development. In production, set `NODE_ENV=production`, build with `pnpm build`, and run `pnpm start` behind HTTPS.

## Records

Daily records and monthly focused-hour goals are stored in MongoDB and scoped to the signed-in account. Session tokens use an HTTP-only, same-site cookie. Passwords are hashed before storage. Each date has one record; saving an existing date marks it as edited and stores its last modified time.

The dashboard derives totals, streaks, consistency rates, habit summaries, and sleep timing from saved records. Empty periods remain empty. No sample productivity data is included.
