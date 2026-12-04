# Data Platform Project Setup

This project has been developed over time by students in the CIS 4339 course.

The current iteration is based on development done by:
* Jeremy Griffith and Edwin Charly in Spring of 2023
* Elliot Farmer Garcia, Agatha	Molski and Chris Blanco in Fall of 2022.

## Requirements

This project uses NodeJS, VUEJS and MongoDB.

## Backend Node Application
```
cd backend
```
Follow instructions in backend README for setup and running as a local instance.

## Frontend Vue 3 Application
```
cd frontend
```
Follow instructions in frontend README for setup and running as a local instance.



## Sprint 3 - D2: Production Deployment

### Prerequisites

- Node.js 22 (tested with v22.23.5)
- npm
- A running backend API
- MongoDB database

Node.js 22 is recommended for compatibility with the existing
Vite and Vitest dependencies.

### Frontend Production Setup

From the project directory:

```bash
cd frontend
npm install
cp -n .env.example .env.local
```

Configure the backend API URL in `.env.local`:

```env
VITE_ROOT_API=http://127.0.0.1:3001
```

For cloud deployment, replace this URL with the deployed
backend HTTPS URL.

Vite reads this variable at build time. Rebuild the frontend
whenever the backend URL changes.

### Build and Test

```bash
npm test
npm run build
```

The production files are generated in `frontend/dist`.

### Serve the Production Build Locally

```bash
npm run serve -- --host 127.0.0.1 --port 4173 --strictPort
```

Open http://127.0.0.1:4173 in a browser.

### Live Deployment

- Frontend: https://cis3339-frontend.onrender.com
- Backend: https://cis3339-backend.onrender.com
- Health check: https://cis3339-backend.onrender.com/health
- Database: MongoDB Atlas
- Deployment branch: main

### Frontend Deployment (Render Static Site)

| Setting | Value |
|---|---|
| Root directory | CIS-3339-Project/frontend |
| Build command | npm install && npm run build |
| Publish directory | dist |
| NODE_VERSION | 22 |
| VITE_ROOT_API | https://cis3339-backend.onrender.com |

Configure the following rule under Redirects/Rewrites:

| Source | Destination | Action |
|---|---|---|
| /* | /index.html | Rewrite |

This supports direct navigation and refreshing nested Vue Router
routes without returning a 404 error.

The existing public/_redirects file remains available for
optional Netlify hosting.

### Backend Deployment (Render Web Service)

| Setting | Value |
|---|---|
| Runtime | Node.js |
| Root directory | CIS-3339-Project/backend |
| Build command | npm install |
| Start command | npm start |
| NODE_VERSION | 22 |
| NODE_ENV | production |
| PORT | 10000 |

Configure these additional environment variables in Render:

- MONGO_URL: private MongoDB Atlas connection string
- JWT_SECRET: securely generated private signing secret
- ORG_ID: organization identifier
- CORS_ORIGIN: https://cis3339-frontend.onrender.com

The CORS origin must match the frontend URL exactly,
without a trailing slash.

For local production preview, use:

    CORS_ORIGIN=http://127.0.0.1:4173

### Remote Database Initialization

MongoDB Atlas provides persistent remote database storage.

To initialize a new demo database, configure the backend
environment privately and follow the backend README:

    cd backend
    npm install
    npm run db:init

The deployed database has already been initialized.

### Demo Accounts

| Username | Password | Role |
|---|---|---|
| admin | admin | Editor |
| user | user | Viewer |

Editors can create and manage records. Viewers have read-only
access. These credentials are for academic demonstration only.
Use synthetic data and remove or restrict demo access after grading.

### Testing Results

- Frontend automated tests: 94 passed.
- Backend automated tests: 166 passed.
- Total automated tests: 260 passed.
- Frontend production build: successful.
- Backend dependency audit: zero vulnerabilities at verification.
- Remote database health check: connected.
- Both deployed demo accounts: login successful.
- Role-based navigation: verified.
- Nested client details page refresh: verified.

### Hosting Limitations

The Render free-tier backend may experience a cold start
after inactivity. Allow the service to start before testing.

### Environment Security

Do not commit private environment files, MongoDB credentials,
or JWT secrets to GitHub. Use environment variables on the
hosting platform and provide grading configuration privately.

### Deployment Verification Checklist

- Production build completes successfully.
- Frontend tests pass.
- Production frontend loads successfully.
- Nested routes support direct navigation and refresh.
- Frontend communicates with the backend API.
- Admin and user accounts authenticate successfully.
- Role-based permissions are enforced.
- Backend connects to the remote MongoDB database.

