<img src="client/public/logo.svg" width="64" alt="CampusConnect logo">

# CampusConnect

**Connect. Collaborate. Grow.**

CampusConnect is a smart campus management and student collaboration application for Full Stack Development training. It brings club memberships, campus events, study resources, private coursework planning, announcements, and lost and found into one workspace.

Local preview during this session is available at [CampusConnect](http://127.0.0.1:5173/) and [API health](http://127.0.0.1:5000/api/v1/health). Public deployment and GitHub upload are pending authorization.

## Users and objectives

- Students can discover and register for activities, join clubs, share and bookmark study resources, track assignments, review calendars, and manage claims and notifications.
- Coordinators can review members and participants, manage assigned clubs and events, and publish club announcements.
- Administrators manage account access, publish campus content, moderate submissions, review contact messages, and view platform analytics.

The project demonstrates React routing and accessible forms, Express REST APIs, and MongoDB transactions for event capacity enforcement.

## Architecture

```mermaid
flowchart LR
    B[React browser] --> P[Vite or deployment proxy]
    P --> A[Express API v1]
    A --> S[Mongoose models]
    S --> M[(MongoDB replica set)]
```

The frontend uses React, Vite, Tailwind CSS, React Router, Axios, Lucide, Recharts, React Hook Form, React Hot Toast, Framer Motion, and date-fns. The server uses Node.js, Express, Mongoose, JSON Web Tokens, bcryptjs, Helmet, CORS, express-rate-limit, express-validator, and dotenv. Vitest, React Testing Library, and Supertest cover automated verification.

```text
client/             React UI, Vite proxy, tests, and public assets
server/src/         Express configuration, domain routes, models, and API tests
server/scripts/     Development seed and administrator initialization
scripts/            Local replica set initialization
docs/               Architecture, API, testing, demo, and academic material
.github/workflows/  CI for lint, database integration tests, and builds
```

## Local setup

Use Node.js 24, npm, and a local MongoDB replica set. On Windows use `npm.cmd` in place of npm if PowerShell blocks the npm shim.

1. Run `npm ci` from the repository root.
2. Create `server/.env` from `server/.env.example`. Set a random `JWT_SECRET` using `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Set `DEMO_PASSWORD` to a private development-only value with at least 12 characters.
3. Start MongoDB on loopback. For a fresh local instance, create its data directory and use `mongod --dbpath .local/mongo --bind_ip 127.0.0.1 --port 27017 --replSet campusconnect`. In another terminal run `node scripts/init-replica.js 27017`. Use an unused port if another service occupies 27017 and update `MONGODB_URI` to match. The example URI uses the `campusconnect_dev` database.
4. Run `npm run seed` to insert the fictional demonstration records. Run `npm run dev` to start the API on 5000 and the web app on 5173.
5. Open [the application](http://127.0.0.1:5173/). Check [API health](http://127.0.0.1:5000/api/v1/health) if a request fails.

The optional `client/.env` configures the Vite API proxy when local ports differ. Change `CLIENT_ORIGIN` if the browser origin changes. The seed enforces loopback and known development database names and retains existing rows. Demo accounts use the password set in `DEMO_PASSWORD` at the time of account creation.

| Role          | Development email                   |
| ------------- | ----------------------------------- |
| Student       | student@demo.campusconnect.test     |
| Coordinator   | coordinator@demo.campusconnect.test |
| Administrator | admin@demo.campusconnect.test       |

For an administrator in a new database, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` privately and run `npm run init-admin`.

## Commands

| Command                | Behavior                                                                   |
| ---------------------- | -------------------------------------------------------------------------- |
| `npm ci`               | Restore workspace dependencies from the lockfile                           |
| `npm run dev`          | Start the API and Vite development server                                  |
| `npm run seed`         | Insert fictional, idempotent development records                           |
| `npm test`             | Run UI and API tests. API integration tests require a loopback replica set |
| `npm run lint`         | Run ESLint                                                                 |
| `npm run format:check` | Check Prettier formatting                                                  |
| `npm run build`        | Build frontend assets                                                      |
| `npm start`            | Start Express. Built frontend assets are served when present               |

With `npm start` and a built frontend, set `CLIENT_ORIGIN` to the URL served by Express if browsing and submitting forms directly there.

## Documentation

- [Project report](docs/PROJECT_REPORT.md)
- [Architecture](docs/ARCHITECTURE.md)
- [MongoDB schemas](docs/DATABASE_SCHEMA.md)
- [REST API reference](docs/API_DOCUMENTATION.md)
- [Verification results](docs/TEST_REPORT.md)
- [Deployment guide](docs/DEPLOYMENT_GUIDE.md)
- [Five-minute demo](docs/DEMO_SCRIPT.md)
- [Viva questions and answers](docs/VIVA_QUESTIONS.md)
- [Development log](docs/DEVELOPMENT_LOG.md)
- [Submission audit](docs/SUBMISSION.md)

## Security and limitations

Session cookies are HttpOnly and use Secure in production. The backend reads current roles from MongoDB, validates mutation origins, filters user-supplied fields, and enforces ownership in handlers. Assignment reminders are generated during app use. Deployment settings require the actual Vercel and Render origins and an Atlas database provisioned with authorization.

CampusConnect was developed for FSD training. Developer attribution may be supplied by the submitting student. The logo and CSS illustrations are original to this project. Google Fonts serve Inter and Plus Jakarta Sans, and the SVG interface icons come from Lucide. Seeded learning links point to their original public publishers. Distributed under the [MIT license](LICENSE).
