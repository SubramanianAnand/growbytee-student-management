# Growbytee Academy Manager

A frontend-only **Student Registration & Report Management System** for an academy or institute. It follows the whole student journey:

**Walk-in → Registration → Admission → Fee details → Batch allocation → Trainer allocation → Class reports → Student progress → Final report**

Built as the Growbytee Global developer interview assignment (React, TypeScript, mock data, no backend).

- **Live demo:** `https://growbytee-student-management-jqxnng62p.vercel.app/`
- **Repository:** `https://github.com/SubramanianAnand/growbytee-student-management.git`

## Demo login

| Email | Password |
|---|---|
| `admin@growbytee.demo` | `Admin@123` |

This is a **demo sign-in only**. There is no server and no real authentication. A flag in the browser stands in for a session.

## Tech stack

| Area | Choice |
|---|---|
| UI | React 18+, TypeScript, Vite |
| Styling | Tailwind CSS |
| Routing | React Router (route-level code splitting with `React.lazy`) |
| Forms | React Hook Form + Zod validation |
| Charts | Recharts |
| Icons | Lucide React |
| Data | JSON seed files + a mock service layer persisted in `localStorage` |

## Features

| Page | What it does |
|---|---|
| **Login** | Validated demo sign-in, show/hide password, credentials displayed |
| **Dashboard** | 8 live summary cards, 5 charts, recent registrations and enquiries, follow-ups, payments, active batches, recent class reports |
| **Student walk-ins** | Enquiry CRUD, lead flow New → Contacted → Counselling → Interested → Admission / Not Interested, follow-up tracking with overdue flags, convert to student |
| **Student registration** | Auto-generated ID (`STU-2026-00126`), photo preview, validation, enquiry pre-fill, edit mode |
| **Students** | Search, filters, sortable columns, pagination, fee status and schedule progress, quick status change |
| **Student profile** | Header, 8 summary cards, tabs (overview, attendance, class reports, tasks, performance, fees, timeline) |
| **Admission & fees** | Fee records, payment entry and history, calculated final/paid/pending, overdue and upcoming payments |
| **Batch management** | Auto batch IDs, trainer clash check, capacity, enrolled students, move students between batches |
| **Employee / trainer allocation** | Six employee types, allocations to batches or students, allocation history |
| **Attendance** | Mark and edit per class, history, per-student attendance, duplicate-proof |
| **Class reports** | Trainer report after every class with attendance and student ratings, polished report view |
| **Tasks** | Assign to a student or a whole batch, status, priority, overdue indicators |
| **Student performance** | Four trainer-rated parameters plus calculated attendance, task completion and overall, history, radar and trend charts |
| **Reports** | Ten reports with date, course, batch and student filters, summary metrics, charts, tables and CSV export |
| **Header** | Global search across students, batches, enquiries and employees; notifications computed from live data; account menu with *Reset demo data* |

## Business rules worth knowing

- Final fee = course fee − discount. Pending = final fee − paid. They are always calculated, never stored.
- A discount cannot exceed the course fee; a payment cannot exceed the pending amount; the final fee cannot drop below what is already paid.
- One attendance record per student, batch and date, enforced in the data layer.
- A batch cannot exceed its capacity, cannot be deleted while it has students, and a trainer cannot be booked into two overlapping classes.
- Mobile numbers must be unique across students. A student belongs to exactly one batch.
- One class report per batch and date. Attendance entered in a report is saved through the same attendance service.
- Performance scores follow explained rules: trainer ratings are 1 to 5; attendance and task completion are percentage ÷ 20; overall is the average of the available scores.
- Deleting a student also removes their fees, attendance, tasks and assessments.

## Screenshots

| | |
|---|---|
| ![Login](docs/screenshots/01-login.png) | ![Dashboard](docs/screenshots/02-dashboard.png) |
| ![Walk-ins](docs/screenshots/03-walk-ins.png) | ![Registration](docs/screenshots/04-registration.png) |
| ![Students](docs/screenshots/05-students.png) | ![Student profile](docs/screenshots/06-student-profile.png) |
| ![Fees](docs/screenshots/07-fees.png) | ![Batches](docs/screenshots/08-batches.png) |
| ![Employees](docs/screenshots/09-employees.png) | ![Attendance](docs/screenshots/10-attendance.png) |
| ![Class report](docs/screenshots/11-class-report.png) | ![Tasks](docs/screenshots/12-tasks.png) |
| ![Performance](docs/screenshots/13-performance.png) | ![Reports](docs/screenshots/14-reports.png) |
| ![Mobile dashboard](docs/screenshots/15-mobile-dashboard.png) | ![Mobile menu](docs/screenshots/16-mobile-menu.png) |

## Getting started

Requires **Node.js 18 or newer**.

```bash
npm install
npm run dev
```

Then open the address Vite prints (usually http://localhost:5173) and sign in with the demo login above.

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Type-check and create the production build in `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint |

## Project structure

```
src/
  app/            App, router, demo authentication
  components/
    common/       Reusable UI: Button, Card, Badge, Modal, DataTable, form fields,
                  toasts, header search, notifications, account menu
    charts/       ReportChart (draws any chart a report describes)
  data/           JSON seed data (students, walk-ins, batches, employees, fees,
                  attendance, classReports, tasks, performance, allocations)
  hooks/          useLoad (data loading), useNotifications
  layouts/        DashboardLayout (sidebar, header)
  pages/          One folder per module
  services/       Mock service layer, one file per entity, plus report loading
  types/          Shared TypeScript types
  utils/          Formatting, constants, calculations (derive.ts), CSV export
docs/             QA checklist and screenshots
```

## Architecture overview

```
JSON seed files  →  mockStore (localStorage)  →  services  →  useLoad hook  →  pages
```

- **No data lives in components.** Pages ask a service for data and render it.
- **`mockStore.createService`** gives every entity `getAll`, `getById`, `create`, `update` and `delete`, with a short simulated delay. On first use it copies the JSON seed into `localStorage`; afterwards changes persist across refreshes.
- **Bulk operations** (saving a whole class's attendance, assigning a task to a batch) use one atomic `mutate` call, so they cannot create duplicates or half-finished saves.
- **Derived values are calculated, not stored.** Fee totals, attendance percentage, course progress and performance scores come from `utils/derive.ts`, so every screen agrees.
- **Reports are data-driven.** Each of the ten reports is a small definition (columns, filters, a `build` function). One shared page renders the filters, metric cards, charts, table and CSV export for whichever report is selected. Adding a report means adding one file and one line in the registry.
- **Notifications are computed** from live records (overdue follow-ups, payments, tasks, classes awaiting a report), so they disappear when the work is done.

## Mock data

Seed files in `src/data/` hold realistic Indian academy data (names, ₹ amounts, four courses, four batches, ten students, ten enquiries, ten employees, fee payments, attendance, class reports, tasks and assessments). The records are linked by ID, for example a student's batch, a fee record's student, an attendance record's batch, and a converted enquiry's student.

- Data is stored in the browser under keys starting with `gb:`. It is per browser and per device.
- **Account menu → Reset demo data** restores the original records and keeps you signed in.
- The seed dates are fixed around early December 2026. Items that depend on today's date (overdue follow-ups, payments and tasks, course progress, notification counts) change as the calendar moves.
- All people and contact details are invented.

## Limitations of this frontend-only demo

- No backend, database or real authentication. The demo sign-in is not secure and must not be reused for real data.
- Data lives in `localStorage` (about 5 MB per browser). Photos are stored as text, so uploads are limited to 300 KB.
- Nothing is shared between browsers or users. There is no concurrent editing and no server-side validation.
- Network delay and failures are simulated only lightly.
- Exports are CSV only. There are no emails, PDFs or file storage.

## Testing

`docs/QA-CHECKLIST.md` lists the manual checks covering every page, create/edit/delete action, validation rule, filter, export, responsive width and keyboard use. `npm run build` and `npm run lint` pass cleanly.

## Accessibility and responsive design

Layouts were checked at desktop, tablet and phone widths. Tables scroll inside their own container, the sidebar becomes a drawer on small screens, and the header search becomes a phone-friendly bar. Forms have labelled controls and inline errors, dialogs close with Esc, the global search follows the combobox pattern with keyboard navigation, and focus is visible on every control.

## Assignment coverage

| Assignment module | Where |
|---|---|
| 1 Student walk-in | Student walk-ins |
| 2 Student registration | Student registration |
| 3 Admission & fee | Admission & fees |
| 4 Batch management | Batch management |
| 5 Employee / trainer allocation | Employee / trainer allocation |
| 6 Student dashboard | Student profile (summary cards) |
| 7 Class / training report | Class reports |
| 8 Student individual report | Student profile (tabs and timeline) |
| 9 Student task module | Tasks |
| 10 Student performance module | Student performance |
| 11 Attendance module | Attendance |
| 12 Main admin dashboard | Dashboard |
