# Viva questions and answers

1. **What problem does CampusConnect solve?** It consolidates education, campus activities, and planning workflows that students often access separately.
2. **Why MERN?** React handles browser state and views, Express and Node.js handle HTTP, and MongoDB persists documents.
3. **What does Mongoose do?** It casts fields, validates schemas, runs queries, and coordinates persistence and transactions.
4. **What is the API version?** Routes are grouped under /api/v1.
5. **What does the health endpoint report?** It returns service status and the Mongoose connection state.
6. **How does a user prove they signed in?** The browser presents an HttpOnly cookie holding a signed, expiring JWT.
7. **Why is the current role read from MongoDB?** Role and account changes take effect without waiting for an older token to expire.
8. **What role does public registration assign?** Student.
9. **How are passwords stored?** As salted bcrypt hashes with a work factor of 12 in the application.
10. **What protects mutating requests from outside origins?** A same-site cookie and a server check of the request origin and fetch metadata.
11. **How are coordinator writes scoped?** The backend compares the coordinator's user ID to the club's assigned coordinator ID.
12. **How are assignments kept private?** All read and write lookups constrain records by the signed-in owner ID.
13. **What prevents duplicate club memberships?** A compound unique index on club ID and user ID.
14. **What prevents duplicate event registrations?** A compound unique index on event ID and user ID and an in-transaction active registration check.
15. **What prevents overbooking?** Competing transactions update the same event document and repeat the capacity check when a write conflict is retried.
16. **Why is a replica set required locally?** MongoDB transactions across multiple documents require a replica set or a sharded deployment.
17. **How does cancellation free a spot?** The transaction updates registration status and decrements the event count together.
18. **What remains after organizers cancel events?** Existing registrations can display the cancelled event and participants receive a notification.
19. **What happens when a resource is submitted?** It starts pending and becomes visible to other users after approval.
20. **How are unsafe resource links limited?** The schema accepts parseable HTTP or HTTPS URL strings.
21. **How does bookmarking work?** A separate document records the unique relationship between a user and a resource.
22. **What can an item claimant see?** The public report and their own claim. Report owners and administrators can review the claims.
23. **How are concurrent claim decisions protected?** The claim and report are updated transactionally, and the shared report document serializes decisions.
24. **How are announcement audiences enforced?** The server filters records by audience, eligible club, and expiration.
25. **How do assignment reminders run?** App access queries approaching deadlines and inserts an in-app notification once per deadline.
26. **Why keep deleted notification records?** Their unique keys prevent already dismissed reminders from reappearing.
27. **What protects the last active admin?** Self-editing is disallowed and administrator changes serialize behind a lock before counting active admins.
28. **What data powers the charts?** Database counts and MongoDB aggregation queries.
29. **What makes the seed idempotent?** Upserts use existing identity keys with insert-only fields.
30. **What does Supertest exercise?** Express request and response behavior against a temporary database on a local replica set.
31. **What happens when the API is unavailable?** Axios times out, then the interface shows an error and a retry action.
32. **Why proxy API requests in production?** Vercel keeps the browser on the same origin for authenticated cookie requests.
33. **How does the SPA handle a route refresh?** Vercel or Express returns index.html for frontend routes so React Router can resolve the path.
34. **How are calendar times displayed?** MongoDB stores timestamps and the browser groups and displays entries in local time.
