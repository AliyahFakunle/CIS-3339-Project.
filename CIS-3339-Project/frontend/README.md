# Data Platform Frontend

This project uses [VueJS 3](https://vuejs.org/) with [Vite](https://vitejs.dev/) and [TailwindCSS](https://tailwindcss.com/).
For form validation [Vuelidate](https://vuelidate-next.netlify.app/) is used.

State management is done via [Pinia](https://pinia.vuejs.org/).

## Project setup

    npm install

### Before startup
You need to either have a local backend running and or use a cloud deployed backend.

Setup a .env file with following variables, e.g.:

    VITE_ROOT_API=http://localhost:3000

VITE_ROOT_API is the URL for the backend API, either on localhost or in the cloud.
### Compiles and hot-reloads for development

    npm run dev

## F4: sessions and editor routes

Run `npm test` for isolated session and role-guard tests; run `npm run build`
to verify the production bundle. Run `npm run dev -- --host 127.0.0.1`
and open the local address printed by Vite to test changes as they are saved.
Set `VITE_ROOT_API` in `.env.local` to your team's running backend for real login.

Manual checks with course test accounts:
- Log in as an editor, refresh a protected page, and confirm the session persists.
- As a viewer, enter `/clientform`, `/eventform`, and `/serviceform` directly;
  each redirects home. Viewer detail and search pages remain accessible.
- Log out, then refresh a protected URL; it redirects to login.
- Replace `authToken` in browser storage with malformed or expired data and refresh;
  the session and saved token are cleared without a crash.

The frontend decodes token claims for navigation only. The backend must verify JWT
signatures and enforce roles on mutation endpoints (S1). Centralized HTTP 401
handling belongs to F2 and should use the store's `clearSession()` cleanup.
