# REST API reference

All paths use /api/v1. Successful responses wrap the result in `data`. Errors use `error.message`. Lists support page and limit and return items, total, page, and limit. Search and category filters apply where shown in the UI. Authentication uses a session cookie.

| Domain                  | Routes                                                                                                                                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account                 | POST /auth/register, /auth/login, /auth/logout. GET /auth/me. GET and PATCH /users/me                                                                                                                             |
| Clubs                   | GET and POST /clubs. GET, PATCH, and DELETE /clubs/:id. POST /clubs/:id/join. DELETE /clubs/:id/membership. GET /clubs/:id/members. DELETE /clubs/:id/members/:userId                                             |
| Events                  | GET and POST /events. GET, PATCH, and DELETE /events/:id. POST /events/:id/register. DELETE /events/:id/registration. GET /events/:id/participants. DELETE /events/:id/participants/:userId. GET /users/me/events |
| Resources               | GET and POST /resources. GET, PATCH, and DELETE /resources/:id. POST and DELETE /resources/:id/bookmark. POST /resources/:id/report                                                                               |
| Assignments             | GET and POST /assignments. GET, PATCH, and DELETE /assignments/:id                                                                                                                                                |
| Calendar and dashboards | GET /calendar, /dashboard, /coordinator/stats, /admin/stats                                                                                                                                                       |
| Lost and found          | GET and POST /lost-found. GET, PATCH, and DELETE /lost-found/:id. POST /lost-found/:id/claims. PATCH /lost-found/claims/:id                                                                                       |
| Announcements           | GET and POST /announcements. GET, PATCH, and DELETE /announcements/:id                                                                                                                                            |
| Notifications           | GET /notifications. PATCH /notifications/:id/read and /notifications/read-all. DELETE /notifications/:id                                                                                                          |
| Administration          | GET /admin/users and /admin/moderation. PATCH /admin/users/:id, /admin/resources/:id, /admin/lost-found/:id. GET /admin/contact. PATCH /admin/contact/:id                                                         |
| Public service          | POST /contact. GET /health                                                                                                                                                                                        |

## Status and filters

200 indicates success and 201 indicates creation. 400 means invalid input, 401 requires sign-in, 403 means scope or role is insufficient, and 404 means the requested route or record is inaccessible. 409 reports conflicts such as a duplicate registration or an exhausted event capacity. Rate limiting responds with 429. Health returns 503 when the database connection is unavailable.

Club and event lists support `view=manage` for authorized managers. Clubs also support `view=joined`. Resources support `view=bookmarked`. Lost and found supports `view=mine`, report type, category, and status. Calendar accepts ISO start and end dates with a maximum interval of 95 days. Assignment filters include status, priority, search, and overdue.
