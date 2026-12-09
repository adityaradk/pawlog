# PawLog

**A pet health tracker for everyday care.** PawLog helps first-time cat and dog owners answer two questions: *What has happened?* and *What do I need to do next?* Owners record vet visits, vaccinations, medications and weights, and PawLog turns them into a dashboard of overdue, today and upcoming care.

CS409 (Fall 2026, UIUC) final project · Team PawLog: Nan Huang (nanh3), Xuejun Zhang (xuejunz2), Aditya Radhakrishnan (aditya63)

**Live app:** see the submission form for the Render link (sign in, sign up, or click **Continue with demo account** for a private copy of two sample pets).

## Stack

- **Frontend:** React + Vite + React Router (HashRouter), Recharts, plain CSS with variables
- **Backend:** Node.js + Express 5 REST API in `server/`
- **Database:** MongoDB Atlas via Mongoose
- **Auth:** bcrypt-hashed passwords, httpOnly session cookie, sessions stored in MongoDB (with a TTL index), every query scoped to the signed-in owner
- **Hosting:** one Render web service serves both the API (`/api`) and the built React app (`/pawlog/`)

## Run locally

```bash
npm install
cp .env.example .env        # put your MongoDB connection string in MONGODB_URI
npm run build && npm start  # app + API at http://localhost:3001/pawlog/

# or, while developing (two terminals):
npm run server              # API on :3001 (restarts on change)
npm run dev                 # Vite on :5173/pawlog/, proxies /api to :3001
```

## Tests

```bash
PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium   # once
npm run build && npm run test:e2e
```

Playwright starts the real Express server against a throwaway in-memory MongoDB (`server/test-server.js`). `e2e/flows.spec.js` runs sign-in, the three key flows and demo reset at 1280px and 375px and saves screenshots to `docs/screenshots/`. `e2e/api.spec.js` checks the backend directly: routes need a session, wrong passwords fail, logout ends the session, one owner can't read or change another owner's data, validation rejects bad input, and logging the same dose repeatedly stores one log.

## Deploy (Render)

New Web Service from this repo. Build command `npm install --include=dev && npm run build`, start command `npm start`, environment variables `MONGODB_URI`, `NODE_ENV=production`, `NODE_VERSION=22`. Atlas must allow connections from Render (Network Access).

## REST API

All routes except sign-up, login and demo require the session cookie. Errors are `{ "message": "..." }`.

| Method & path | What it does |
|---|---|
| `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | Accounts and sessions |
| `POST /api/auth/demo`, `POST /api/auth/reset-demo` | Fresh demo account with sample data; reset it |
| `GET/POST /api/pets` | List and add pets |
| `GET/POST /api/records`, `GET/PUT/DELETE /api/records/:id` | Vet visits and vaccinations, with optional weight and follow-up |
| `GET /api/tasks`, `GET/PATCH /api/tasks/:id` | Follow-ups and reminders; PATCH `{ completed }` |
| `GET/POST /api/medications`, `GET /api/medications/:id` | Medications and schedules |
| `GET /api/dose-logs`, `PUT/DELETE /api/medications/:id/doses/:key` | Idempotent dose logging (given / dismissed) |
| `GET/POST /api/weights`, `PUT/DELETE /api/weights/:id` | Weight entries |

List endpoints take `?petId=`. The frontend only talks to the API through `src/data/store.js`.

## Screen map

```
/#/signin, /#/signup          Sign in (with "Continue with demo account"), sign up
/#/                           Dashboard: Overdue / Today / Upcoming, per pet or all pets
/#/timeline?type=…            Health timeline with filters (All, Vet visits, Vaccinations, Weight)
/#/records/new                Add a vet visit or vaccination (+ optional follow-up reminder)
/#/records/:id[/edit]         Record detail (linked follow-up, edit, delete with confirmation)
/#/tasks/:id                  Task detail ("Created from: Vet visit, Nov 17" links back)
/#/medications[/new]          Medications, today's doses, add medication
/#/medications/:id            Dose history: given, dismissed (not given), missed
/#/weight                     Weight trend chart, kg/lb toggle, change since previous, edit/delete
/#/pets[/new]                 Pets and add-pet form
/#/settings                   Account, reset demo data, sign out
```

The pet switcher (top bar) is always visible. Desktop uses a sidebar; phones (≤860px) use a bottom navigation bar.

## Key flows

1. **Visit → follow-up:** add a record, switch on *Create a follow-up reminder*, enter the vet’s date. The confirmation names what was created and links to the task, and the task links back to its record.
2. **Medication tracking:** *Mark as given* logs a timestamped dose (with Undo). *Dismiss* only hides the reminder and is shown as “Dismissed – not recorded as given”. Logging is idempotent per dose.
3. **Weight review:** log weights with explicit units, see the latest, previous and change, a trend chart, and a table of entries.

## Code structure

```
server/                Express app, routes, auth, Mongoose models, demo seeding
src/data/store.js      the ONLY place the frontend calls the API
src/data/seed.js       demo data, built relative to the owner's today (used by the server)
src/data/dates.js      date helpers ("4 days overdue", "In 10 days")
src/state/             app context (session, selected pet, refresh) and toasts
src/components/        layout, cards, shared UI (badges, dialogs, fields)
src/pages/             one file per screen
e2e/                   Playwright UI and API tests
docs/                  design write-up, evaluation docs, video script, screenshots
```

## Evaluation docs

- [docs/design-and-evaluation.md](docs/design-and-evaluation.md): design decisions, evaluation findings and revisions (with before/after screenshots)
- [docs/video-script.md](docs/video-script.md): demo video script
- [docs/eval-script.md](docs/eval-script.md): pitch, target users, evaluator tasks, moderator notes
- [docs/feedback-log.md](docs/feedback-log.md): issue log with severity scale (Round 1 and 2)
- [docs/evaluating-others.md](docs/evaluating-others.md): Nielsen’s 10 heuristics checklist for evaluating other teams

## Acknowledgments / AI use

As the course academic integrity policy requires citing all contributing sources:

- **Most of the code, tests and documentation were generated with Claude Code (Anthropic) under team direction.** The team wrote the proposal, set the requirements and reviewed the results. Claude was also used as an AI reviewer in our Dec 8 follow-up heuristic review; those findings are labeled as AI-assisted in the evaluation docs.
- Libraries: [Express](https://expressjs.com), [Mongoose](https://mongoosejs.com), [bcryptjs](https://github.com/dcodeIO/bcrypt.js), [cookie-parser](https://github.com/expressjs/cookie-parser), [mongodb-memory-server](https://github.com/typegoose/mongodb-memory-server), [React](https://react.dev), [React Router](https://reactrouter.com), [Vite](https://vite.dev), [Recharts](https://recharts.org), [Lucide icons](https://lucide.dev), [Playwright](https://playwright.dev); font [Nunito](https://fonts.google.com/specimen/Nunito) (Google Fonts).
- Heuristics: Jakob Nielsen, [10 Usability Heuristics for User Interface Design](https://www.nngroup.com/articles/ten-usability-heuristics/) and the [severity ratings](https://www.nngroup.com/articles/how-to-rate-the-severity-of-usability-problems/) scale.
- Competitor research cited in the proposal: 11pets, Digitail Pet Parent.
