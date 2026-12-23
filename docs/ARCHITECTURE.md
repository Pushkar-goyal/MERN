# Architecture

```mermaid
sequenceDiagram
    participant Student
    participant React
    participant Express
    participant MongoDB
    Student->>React: Submit login
    React->>Express: POST /api/v1/auth/login
    Express->>MongoDB: Find active user and retrieve hash
    Express->>Express: Compare password
    Express-->>React: Profile plus HttpOnly session cookie
    React->>Express: GET /api/v1/dashboard
    Express->>MongoDB: Resolve the user's current role and dashboard data
    Express-->>React: Authorized records and metrics
```

The browser uses Axios under /api/v1. Vite proxies requests locally. Express resolves the session cookie and returns a data envelope. Mongoose performs schema validation, references, indexing, and persistence.

## Authorization boundaries

Public registration always sets the role to student. User identity and current role are loaded on every authenticated request. A coordinator must be assigned to the club in question. Assignments and notifications are scoped to an owner in the database query. Ownership claims are readable only by the claimant, report owner, or an administrator. An administrator role lock serializes role changes, and the actor is checked again inside the transaction.

## Event registration

1. Load the event and the student's current registration inside a transaction.
2. Check status, registration deadline, open flag, duplicate status, and remaining seats.
3. Change the count on the event document, which serializes competing registrations through write conflicts.
4. Upsert the student's unique event registration and its deduplicated notification.
5. Commit the transaction. When MongoDB retries after a write conflict, recheck the latest capacity.

Cancellation and participant removal use the same count update and cancel the registration. Manager event cancellation marks the event cancelled and notifies active registrants. Registrants retain a record of the cancelled event.

## Frontend and production routing

React Router controls workspace navigation and guards role-specific views. Display guards supplement server checks. Deploy Vite assets and use Vercel's same-origin API rewrite to Render. The deployment sets Secure cookies and configures the allowed browser origin. Express can also serve the built frontend from the same origin.
