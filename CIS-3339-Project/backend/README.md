# Backend

This implementation is for NodeJS based on [Express](https://expressjs.com/) and [MongoDB](https://www.mongodb.com/) and uses [mongoose](https://mongoosejs.com/) as the ODM.

## Project setup

Install all dependencies.

    npm install

### Before startup
You need to setup a MongoDB database (can be local or remote).

Make sure you have a collection named 'org' in your database that contains at least one organization with the orgid listed in your environment variable (see below).

An example document inside the org collection in the DB could look like:
```
{
    "_id" : ObjectId("64e0380b3cc28d087655693b"),
    "name" : "Community Center"
}
```

The database also needs to contain users with hashed passwords and their role. We provide a sample script to create hashed passwords. Please read more about hased password with bcrypt https://heynode.com/blog/2020-04/salt-and-hash-passwords-bcrypt/. There should be at least one user with the viewer role and one with the editor role.

An example document inside the 'users' collection in the DB could look like:
```
{
    "_id" : ObjectId("64e03e5e3cc28d0886756963"),
    "username" : "marry",
    "role" : "editor",
    "password" : "$2b$10$Vt4jS2ORVImiuyhvAbS1DO8tnEUB0buUUadpFVoho6TfJXzKbRi8a",
    "org" : ObjectId("64e0380b3cc28d087655693b")
}
```

Setup a private .env file with MONGO_URL, PORT, ORG_ID, JWT_SECRET and CORS_ORIGIN. Use .env.example as a template.

    MONGO_URL= that is the Mongo URL connection string
    PORT= e.g.3000
    ORG_ID = that is the orgid
    JWT_SECRET=this can be a randomly generated string. It is used to verify JWT tokens
    CORS_ORIGIN=http://localhost:5173

### Compiles and hot-reloads for development

To start up the backend for devlopment run:

    npm start

## Postman Documentation

More details about the API endpoints can be be found at <https://documenter.getpostman.com/view/25012176/2s9Y5Zv1xz>


## Sprint 3 S1 authentication (Charles)

Use Node.js 22 or newer. Run `npm install`, then `npm test` from `backend/`.
The tests use temporary local Express servers, generated test signing keys and
mocked user lookups. They never connect to or modify the team's database.
`npm start` runs `node app.js` and does not require nodemon.

### Middleware contract for route integration (Ihsan)

```js
const requireAuth = require('../auth/requireAuth');
const requireRole = require('../auth/requireRole');

router.get('/', requireAuth, readHandler);
router.post('/', requireAuth, requireRole('editor'), createHandler);
```

The existing `require('../auth/authMiddleWare')` still works as `requireAuth`.
Named destructuring is also supported:
`const { requireAuth, requireRole } = require('../auth/authMiddleWare')`.

- Missing, malformed, invalid or expired tokens receive HTTP 401 with `{ error }`.
- Authenticated users have verified `req.user.role` and `req.user.orgId`.
- `requireRole('editor')` returns HTTP 403 for viewers before the handler runs.
- Login tokens retain `name` and `role` for F4, and add `orgId` from the stored user
  plus `sub` containing the user's ID. Request-body role/organization fields are ignored.
- Unknown usernames and incorrect passwords return the same HTTP 401 status and
  `{ "error": "Invalid username or password" }` response.
- Tokens issued before S1 lack `orgId`; users must log in again after this update.
  F2's existing 401 interceptor handles that transition.

Route wiring, database organization filtering, B2's error handler and `/health`
remain Ihsan's integration work. Apply `requireAuth` to every client/event/service
read and both middleware functions to every mutation. Use only `req.user.orgId`
for organization scope. The existing schemas use `clients.orgs` (an array),
`events.org` and `services.org`; filters must match these actual field names.
A token alone does not scope database queries. Full S1 is complete only after
route wiring and organization-isolation checks pass.

### CORS and private configuration

`CORS_ORIGIN` must be one frontend origin, for example `http://localhost:5173`
or the final deployed frontend origin. Other browser origins are not granted
CORS access. Authorization/JSON preflights are supported. Tools without an
Origin header may call the API but still require authentication where protected.
Missing, wildcard or path-containing origins are rejected at startup.

Keep the real backend `.env` private; it is ignored by Git. `.env.example`
contains placeholders only. The assignment screenshot asks for the real backend
and frontend environment files through Canvas, including the MongoDB connection
string, separately from the GitHub source. Coordinate that submission with the
team; do not put actual credentials into this README, a PR, or a commit.

For final integration, the team should verify the seeded `user/user` viewer and
`admin/admin` editor logins, viewer 403s on real mutation endpoints, cross-organization
404s, F4 refresh behavior, F2 cleanup after a rejected token, and the deployed
frontend origin. These end-to-end checks depend on the completed S1 route wiring.
