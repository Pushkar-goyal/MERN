# Test report

## Automated results

| Check                       | Result | Evidence                                                                                                                                                                                     |
| --------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vitest and Supertest        | PASS   | 14 passed across 2 test files. 0 failed and 0 skipped                                                                                                                                        |
| MongoDB integration         | PASS   | Enrolled one of two simultaneous requests for the single available seat. Cancelling freed the seat for the other student                                                                     |
| Authorization and privacy   | PASS   | Covered forced student registration role, admin denial, coordinator club scope, private assignment ownership, and claim review access                                                        |
| Campus API workflows        | PASS   | Covered membership, event dates and deadlines, resource search and approval, bookmarks, assignment CRUD, calendar and dashboard data, reporting and claims, notices, contacts, and analytics |
| Persistence                 | PASS   | Test suite reconnected to MongoDB and retrieved an existing assignment. Restarted local API returned 20 events and 10 clubs                                                                  |
| ESLint                      | PASS   | npm run lint completed successfully                                                                                                                                                          |
| Prettier                    | PASS   | npm run format:check completed successfully                                                                                                                                                  |
| Vite production build       | PASS   | 3,083 modules transformed. Largest entry chunk was about 431 kB before gzip                                                                                                                  |
| Production browser smoke    | PASS   | Express served the production bundle at /events. A reload rendered event results from MongoDB with an empty warning and error console in the smoke tab                                       |
| Production dependency audit | PASS   | npm audit --omit=dev --audit-level=high returned zero known vulnerabilities at verification time                                                                                             |

The database integration suite requires a local replica set. It uses a randomly named test database and drops only that database at teardown. UI tests cover form validation, filters, pagination, and retry behavior. CI is configured to start MongoDB in a disposable container.

## Browser checks

| Workflow                                                               | Result                    |
| ---------------------------------------------------------------------- | ------------------------- |
| Public landing with MongoDB events and clubs                           | PASS                      |
| Seeded sign-in for all three roles, student sign-out and redirect      | PASS                      |
| Student dashboard, theme switches, calendar agenda                     | PASS                      |
| Event register and cancel, club join and leave                         | PASS                      |
| Resource search, bookmark, and removal                                 | PASS                      |
| Assignment creation, completion, refresh persistence, and deletion     | PASS                      |
| Coordinator overview and member roster                                 | PASS                      |
| Administrator overview, charts, moderation, and contact inbox views    | PASS                      |
| Public mobile nav and width at 390 × 844                               | PASS                      |
| All 30 required page routes render with their expected heading         | PASS                      |
| Exhaustive browser testing of every management mutation and breakpoint | Pending expanded coverage |

Browser screenshots of the landing and student dashboard were captured and displayed during verification. The working preview uses http://127.0.0.1:5173 and the API uses http://127.0.0.1:5000/api/v1.

## Security verification scope

Automated checks exercised registration role enforcement, access control, private claims, password-hash exclusion, invalid URL rejection, and cross-origin mutation rejection. The source archive is generated from tracked files. No critical issue was identified by the performed dependency and functional checks. Hosted policies, operational security, and a comprehensive independent security assessment are outside the verified scope.
