# Deployment guide

Public deployment and repository upload require explicit authorization. Use the repository root for both providers.

1. Provision a MongoDB Atlas database and configure a dedicated database user for CampusConnect. Restrict network access to the backend's egress. Preserve the database name in the URI and store it privately. See [MongoDB cluster connection guidance](https://www.mongodb.com/docs/manual/connect-to-cluster/).
2. Create the Render service using `render.yaml`. Its health check is `/api/v1/health`. Set `MONGODB_URI` and the eventual Vercel origin in `CLIENT_ORIGIN`. Keep `JWT_SECRET` in the deployment environment. See the [Render Blueprint specification](https://render.com/docs/blueprint-spec).
3. Replace `https://replace-with-render-origin.invalid` in `vercel.json` with the actual Render service origin. Link Vercel to the authorized repository. Vercel builds to `client/dist` and forwards API requests without changing the browser's origin. Leave `VITE_API_BASE_URL` unset. See [Vercel external rewrites](https://vercel.com/docs/routing/rewrites).
4. Initialize a production administrator with `npm run init-admin` in a trusted environment using the production credentials and three private `ADMIN_*` values. Remove the initialization password from the environment afterward. Production blocks development seeding.
5. Verify the backend health URL, browser session cookie, protected route reload, event capacity, persistence, and coordinator scope on the actual deployment. Check current free-tier quotas before provisioning without incurring charges.
6. Record verified GitHub, frontend, and backend links in README and SUBMISSION. Verify the actual remote commit count and the institutional threshold.
