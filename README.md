# NEXORA

A personal workspace for deadlines, focus sessions, habits, calendar entries and notes. The dashboard combines a task queue with a daily briefing calculated from your activity.

## Features

- Schedule deadlines, set priorities and track completed work.
- Run a Pomodoro timer, track habits and review productivity charts.
- Search activity by date and category. Pause recording or clear up to 100 saved entries without deleting workspace items.
- Export your workspace as JSON or download selected data as CSV.
- Keep accounts separate through server-side record ownership checks.

## Screenshots

These earlier dashboard captures use fictional sample data. The current release starts empty and includes Privacy and History.

![Sample analytics](docs/analytics.png)

| Habit tracking | Focus timer |
| --- | --- |
| ![Habit tracking](docs/habits.png) | ![Focus timer](docs/focus.png) |

## Run on your computer

Use Node.js 24 and npm. Open a terminal in the folder with package.json.

~~~sh
npm ci
node test-workspace.mjs
npm run build
~~~

Initialize the local database once in a clean checkout. This migration creates the records table.

~~~sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_jittery_blue_blade.sql
npm run dev
~~~

Open [localhost](http://localhost:5173) and use the local sign-in simulation. Development data stays separate from hosted data. On subsequent runs use `npm run dev`.

## Source guide

| Location | Purpose |
| --- | --- |
| app/ | Homepage, account integration, dashboard route and API |
| examples/dashboard/src/preview/ | React source for dashboard screens and shared state |
| lib/workspace.mjs | Account-scoped reads, changes, exports and history |
| db/ and drizzle/ | Cloudflare D1 schema and SQL migration |
| public/ | Dashboard bundle, styles and branding |
| test-workspace.mjs | Local SQLite tests for isolation, clearing, exports and history |

The dashboard bundle is checked in. After editing the dashboard React source, run these commands from the repository root and commit the regenerated public/personal.js as well.

~~~sh
npm --prefix examples/dashboard install
npm --prefix examples/dashboard run build
~~~

## Hosting and privacy

This is a source snapshot of the server-backed NEXORA website. The live site uses ChatGPT sign-in, a trusted identity gateway and Cloudflare D1. The repository includes local binding names only. It contains no hosted records or live project ID.

GitHub Pages cannot run the server routes. Before any independent public deployment, configure trusted authentication and a database for the destination. The current backend relies on identity headers supplied by the hosting gateway. Never expose it directly to untrusted client-supplied identity headers.
# nex
