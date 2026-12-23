# Tasklane web app

React 19, TypeScript and Vite 8. This client talks to the Laravel API through JSON. It needs no direct database credentials. Use Node 24 LTS, npm and Google Chrome for the browser tests.

## Local setup

Start the Laravel API on `http://127.0.0.1:8019` and configure its `FRONTEND_URL=http://127.0.0.1:5179`. Run the Django worker for automatic overdue handling. In the frontend directory run the following in PowerShell. On Linux replace Copy-Item with `cp .env.example .env`. The default URL works without an environment file.

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

Open `http://127.0.0.1:5179`. Use the same hostname as the allowed origin. `VITE_API_URL` ends in `/api`. Never put credentials, signing keys or private database settings in Vite variables. The browser receives their values.

For local seed data use `admin@tasklane.test` or `sam@tasklane.test` with the demo-only password `DemoOnly!2026`. A new account has no assignments until an admin assigns a task. To compare roles side by side, open a separate browser profile or private window.

## What to try

1. Sign in as admin and create a project. Open its card and choose New task. Enter the title, description, team member, priority and UTC due date. The pencil allows edits and reassignment while active. Only empty projects can be deleted.
2. Sign in as the selected user. Open My tasks and expand a title to read the description. Change a task to In progress and then Done. Completion is final. The dashboard shows only that member's assignments.
3. Check the seed overdue item as admin. Only the admin sees Close. After confirmation both views show Closed. If the deadline passed before the sweep, the task reads Past due and is locked. Use the refresh button to see the latest changes.

`src/main.tsx` renders the workspace and hash routes `#/projects`, `#/projects/{id}` and `#/tasks`. `src/forms.tsx` contains authentication and native dialogs. `src/api.ts` handles bearer tokens, errors and UTC dates. `src/styles.css` handles responsive layouts and focus states. Inter is bundled locally. A tab stores its Sanctum token in sessionStorage. Logout revokes the token and clears the tab. Treat XSS prevention as essential. The API enforces permissions independently. Opening a project filters the already scoped list. For much larger datasets add pagination to the API and client together.

## Test the production build

Stop the dev process first. Both modes use port 5179. In one terminal run the following.

```sh
npm run build
npm run preview
```

With the seeded Laravel service running on port 8019 and Google Chrome installed, use a second terminal in this repository.

```sh
npm test
```

The default test signs in both roles, checks the restricted task list, searches for seeded records, filters overdue work, checks mobile navigation, inspects the layout and signs out. PNGs are written to ignored `test-results/`. Use a fresh seed with the example tasks unchanged. The test blocks requests to other origins.

In the combined handoff, `TASKLANE_FULL_TEST=1` also exercises creating and editing projects, assigning a task, the user changing status, a Django sweep and the admin closing the task. It needs the sibling repositories and `../checks/fixture.php`, PHP on PATH, a Python environment with Django (or `PYTHON` pointing to its executable), and a disposable local MySQL database. The sweep processes all eligible tasks. See the handoff guide for exact commands.

## Hosting later

Set `VITE_API_URL` to the HTTPS API base including `/api` **before** building. Set Laravel's allowed frontend origin to the exact HTTPS site origin, then refresh cached configuration. Run `npm ci` and `npm run build`. Serve `dist/` at the root of an HTTPS static site. Hash links need no server rewrite. Never serve the Vite development server publicly. Rebuild if the public API origin changes. Verify sign-in, CORS, creation, update and close in a private browser session.
