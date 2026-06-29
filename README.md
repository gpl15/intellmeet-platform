# IntellMeet

AI-powered enterprise meeting and collaboration platform built with a MERN-style stack.

## Assignment Context

- Program: Month 2
- Domain: Web Development
- Duration: 2-month project
- Project window: 28 May 2026 - 6 Jul 2026
- Title: IntellMeet AI-Powered Enterprise Meeting & Collaboration Platform
- Portal documents: `Instructions.pdf`, `Zidio Web.pdf`

The assignment asks for an AI-powered enterprise meeting and collaboration platform for modern remote and hybrid teams, with real-time video meetings, live chat, screen sharing, automatic transcription, AI-generated summaries, smart action item extraction, collaborative workflows, and a production-grade MERN implementation.

## What Is Included

- React 19 + TypeScript + Vite client
- Express 5 + TypeScript API
- MongoDB with Mongoose models
- JWT authentication with bcrypt password hashing
- Socket.io meeting presence, chat, notes, transcript, and WebRTC signaling hooks
- AI meeting summaries and action items
- Local AI fallback when `OPENAI_API_KEY` is not set
- Dashboard, meeting room, task board, analytics, and markdown export
- Docker, Docker Compose, Kubernetes manifests, and GitHub Actions CI

## Step By Step: Run Locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your environment file:

   ```bash
   cp .env.example .env
   ```

3. Optional: set `OPENAI_API_KEY` in `.env` for live AI summaries.

4. Start the full stack:

   ```bash
   npm run dev
   ```

5. Open the client:

   ```text
   http://localhost:5173
   ```

6. Sign in with the demo account:

   ```text
   admin@intellmeet.dev
   Password123!
   ```

The API runs on `http://localhost:5001`. If MongoDB is not available, the server uses an in-memory demo store so the product remains clickable.

## Step By Step: Main Workflows

1. Sign in or register.
2. Create a meeting from the dashboard.
3. Join the meeting room.
4. Use camera, mic, screen sharing, and recording controls.
5. Send chat messages and edit shared notes.
6. Add transcript lines in the AI tab.
7. Click `Generate AI` to produce a summary and action items.
8. Review action items on the dashboard task board.
9. Export a meeting summary as markdown from the AI tab.

## Scripts

```bash
npm run dev          # server and client together
npm run dev:server   # Express API only
npm run dev:client   # Vite client only
npm run typecheck    # TypeScript checks for both apps
npm run build        # production builds for both apps
npm run seed         # seed MongoDB if configured
```

## Docker Compose

```bash
docker compose up --build
```

Services:

- Client: `http://localhost:5173`
- API: `http://localhost:5001`
- MongoDB: `mongodb://localhost:27017/intellmeet`

## Environment

Copy `.env.example` to `.env` and update secrets before production. For deployment, set:

- `MONGODB_URI`
- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `CLIENT_URL`
- `OPENAI_API_KEY`
- `VITE_API_URL`
- `VITE_SOCKET_URL`

## Project Structure

```text
apps/
  client/   React workspace, dashboard, meeting room
  server/   Express API, models, routes, sockets, AI service
infra/
  k8s/      Kubernetes manifests
.github/
  workflows/ci.yml
```

## Production Notes

- Replace demo JWT secrets with long random values.
- Run MongoDB as a managed service for production.
- Add Redis adapter for Socket.io before horizontal scaling.
- Place the API behind HTTPS for secure camera, mic, and screen APIs in deployed environments.
- Use Sentry, Prometheus, and Grafana in the deployment layer for observability.
