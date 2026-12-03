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
cp .env.example .env.local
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

### Static Hosting (Netlify)

Configure the following deployment settings:

- Base directory: CIS-3339-Project/frontend
- Build command: npm run build
- Publish directory: dist
- NODE_VERSION: 22
- VITE_ROOT_API: deployed backend HTTPS URL

The public/_redirects file is copied into the production
directory and provides SPA routing fallback:

    /* /index.html 200

This allows nested routes such as /clientdetails/:id
to load when refreshed directly.

For other static hosting providers, configure an equivalent
fallback to index.html.

### Backend Integration

The backend must be running and connected to MongoDB.

Configure the Sprint 3 backend CORS_ORIGIN to match the
frontend origin exactly.

For local production preview:

    CORS_ORIGIN=http://127.0.0.1:4173

For cloud deployment, use the deployed frontend HTTPS origin.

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

