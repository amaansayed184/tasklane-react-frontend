# Tasklane · Project workspace

[Open the live demo](https://tasklane-malta.up.railway.app) · [API overview](https://tasklane-malta.up.railway.app/api)

Use the privately supplied reviewer accounts. The first request can take longer while the demo wakes up.

A responsive dashboard for assigning tasks, tracking deadlines and closing overdue tasks. Admins manage the entire team's work. Members see their own assignments and update progress from the task list.

**React 19 · TypeScript 7 · Vite 8 · Playwright with Chrome**

[Laravel API](https://github.com/amaansayed184/tasklane-laravel-api) · [Django worker](https://github.com/amaansayed184/tasklane-django-overdue) · [Local setup](#local-setup) · [Browser tests](#test-the-production-build)

![Admin project dashboard with completion counts, assignments and overdue controls](docs/admin-projects.png)

## Screens and permissions

| View | What you can do |
|---|---|
| Sign in and registration | Authenticate with Sanctum. New accounts always start as ordinary members |
| `#/projects` | Review project completion, overdue counts and tasks within your role. Admins can create projects |
| `#/projects/{id}` | Inspect tasks in one project. Admins can edit the project, remove it when empty, and create or reassign active tasks |
| `#/tasks` | Search by title, description, project or assignee and filter by status. Members can update their own active tasks. Admins can close overdue tasks |

<details>
<summary>Phone layouts for members and admins</summary>

| Member task list | Admin task form |
|---|---|
| <img src="docs/mobile-tasks.png" alt="Member tasks with status selectors" width="315"> | <img src="docs/mobile-form.png" alt="Admin form for assigning a new task" width="290"> |

</details>

## Architecture

The browser calls the [Laravel JSON API](https://github.com/amaansayed184/tasklane-laravel-api#json-contract) with a Sanctum bearer token. Laravel checks role and ownership and reads MySQL. The [Django worker](https://github.com/amaansayed184/tasklane-django-overdue#how-overdue-handling-works) marks expired tasks in that same database. The browser needs only the API address.

| Module | Responsibility |
|---|---|
| [Workspace](src/main.tsx) | Hash navigation, project cards, task search, scoped views and refresh |
| [Forms](src/forms.tsx) | Sign-in, registration, native dialogs, assignment and confirmation |
| [API client](src/api.ts) | JSON requests, typed data, timeout handling and UTC calendar dates |
| [Styles](src/styles.css) | Responsive layouts, focus states and locally bundled Inter type |

The token stays in sessionStorage for the tab. Sign out revokes it through `POST /api/logout` and clears local state. Sign in uses `POST /api/login`. The workspace loads `GET /api/me`, `GET /api/projects` and `GET /api/tasks`. Only admins request `GET /api/users`.

Members use `PATCH /api/tasks/{id}/status` to move between `TODO` and `IN_PROGRESS` or finish either as `DONE`. The client sends `expected_status` to catch stale changes. Once the UTC due day ends, active controls lock. The worker marks the task `OVERDUE`, then an admin can close it via `POST /api/tasks/{id}/close`. Both `DONE` and `CLOSED` are final. The workspace refreshes on demand, after edits, on focus and every minute while visible.

## Local setup

Use Node 24 LTS and npm. Chrome is required for the browser tests. Follow the [API setup and local seed instructions](https://github.com/amaansayed184/tasklane-laravel-api#start-locally), then start the Laravel API on `http://127.0.0.1:8019` and configure its `FRONTEND_URL=http://127.0.0.1:5179`. Run the [Django worker](https://github.com/amaansayed184/tasklane-django-overdue#setup) for automatic overdue handling. In the frontend directory run the following in PowerShell. On Linux copy [the template](.env.example) with `cp .env.example .env`, then run the same npm commands. The default URL works without an environment file.

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

Open `http://127.0.0.1:5179`. Use the same hostname as the allowed origin. `VITE_API_URL` ends in `/api`. Never put credentials, signing keys or private database settings in Vite variables. The browser receives their values.

For **local demo data only**, use `admin@tasklane.test` or `sam@tasklane.test` with the demo-only password `DemoOnly!2026`. A new account has no assignments until an admin assigns a task. To compare roles side by side, open a separate browser profile or private window.

## What to try

1. Sign in as admin and create a project. Open its card and choose New task. Enter the title, description, team member, priority and UTC due date. The pencil allows edits and reassignment while active. Only empty projects can be deleted.
2. Sign in as the selected user. Open My tasks and expand a title to read the description. Change a task to In progress and then Done. Completion is final. The dashboard shows only that member's assignments.
3. Check the seed overdue item as admin. Only the admin sees Close. After confirmation both views show Closed. If the deadline passed before the sweep, the task reads Past due and is locked. Use the refresh button to see the latest changes.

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

The default test signs in both roles, checks the restricted task list and seeded records, filters overdue work, checks mobile navigation, inspects the layout and signs out. PNGs are written to ignored `test-results/`. Use a fresh seed with the example tasks unchanged. The test blocks requests to other origins.

### Full workflow

Follow the [integration setup](https://github.com/amaansayed184/tasklane-laravel-api#integration-tests) to clone all three repositories and copy the shared `checks` directory. Start the local API and production preview with freshly seeded demo records. PHP must be on PATH. The [browser test](tests/smoke.mjs) creates a disposable project, assigns a task, changes its status as a member, invokes Django and closes the overdue task as admin. The sweep touches all eligible rows, so use a disposable MySQL database.

**Linux** from inside the frontend repository

```bash
PYTHON="$PWD/../django-overdue/.venv/bin/python" TASKLANE_FULL_TEST=1 npm test
```

**Windows PowerShell** from inside the frontend repository

```powershell
$env:PYTHON = (Resolve-Path ..\django-overdue\.venv\Scripts\python.exe).Path
$env:TASKLANE_FULL_TEST = '1'
npm.cmd test
Remove-Item Env:TASKLANE_FULL_TEST
```

### Local results

- TypeScript checking and the Vite production build passed on Node 24.21.0.
- Chrome passed the full two-role browser workflow at desktop and phone widths. Viewports included 1440 × 1140, 390 × 844 and 360 × 800.
- The test checked navigation, scope, filters, assignment, overdue controls, sign-out, horizontal overflow and status badge placement. No page exceptions or HTTP errors appeared during the passing run.
- All screenshots above use local demo data. The hosted workflow also passed in Chrome on Windows at desktop and mobile widths. Physical devices and other browser engines remain unverified.

## Deployment

The hosted demo uses the [Railway build](https://github.com/amaansayed184/tasklane-laravel-api#redeploy-on-railway). The image builds the frontend with `VITE_API_URL=/api` and serves it alongside Laravel at the same HTTPS origin. The hosted check covered sign-in, task creation, a member update, an overdue task, admin closure and sign-out.

### Hosting React separately

Set `VITE_API_URL` to the HTTPS API base including `/api` **before** building. Set Laravel's allowed frontend origin to the exact HTTPS site origin, then refresh cached configuration. Run `npm ci` and `npm run build`. Serve `dist/` at the root of an HTTPS static site. Hash links need no server rewrite. Never serve the Vite development server publicly. Rebuild if the public API origin changes. Verify sign-in, CORS, creation, update and close in a private browser session.
