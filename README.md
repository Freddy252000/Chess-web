# Chess Academy – Website + Admin Panel (React + Vite)

One React app with two parts, both talking to the API in `../server`:

| URL | What | Who |
|---|---|---|
| `/` `/about` `/programs` `/coaches` `/tournaments` `/news` `/gallery` `/contact` `/enroll` | **Public website** | everyone |
| `/admin` | **Admin panel** (role-based: admin = everything, staff = coach panel, student = student portal) | logged-in users |

The admin panel is a separate JS chunk, so website visitors never download it.

## Run in development (two terminals)
```powershell
cd server
npm run dev          # API on http://localhost:4000
```
```powershell
cd web
npm install
npm run dev          # http://localhost:5173  (proxies /api and /uploads to :4000)
```
Dev demo logins are shown on the login page: `admin / admin123`, `vikram / staff123`, `arjun / student123`.

## Production (single server)
```powershell
cd web
npm run build        # creates web/dist
cd ../server
npm run build
npm start            # serves the API + website + admin panel on one port
```
The server automatically serves `../web/dist` (override with `WEB_DIST`). All non-`/api` routes fall back to `index.html`.
If the API is hosted on a different domain, build with `VITE_API_URL=https://api.example.com` and add the site to `CORS_ORIGIN`.

## Admin panel features
* **Dashboard** – students/staff/attendance/performance stats, 12-month trend, activity, upcoming matches, batch & level breakdown, new-enquiry count
* **Students** – search & filter, CSV export, add/edit (with photo + login), profile, attendance (12-month chart), performance (skills, history, coach comments), monthly report, assessments, delete
* **Staff** – CRUD with photo, batches, login; assigned matches
* **Attendance** – per date & batch, mark all present/absent, edit past days (coaches only see their batches)
* **Performance** – ranking, academy trend, "needs attention", quick assessments
* **Matches** – schedule/edit/cancel, pick students & coaches, record results (top-3 ranks appear on the website)
* **Reports** – monthly academy report and individual student reports, each with **PDF download** (logo + brand colours, one A4 page per student; "All students" = one PDF with a page each), CSV and print
* **Branding** – Site settings → "Logo, name & colours": academy name, logo upload, main / accent / secondary colour (6 ready-made themes, live preview). Applies to the website, admin panel, login page, browser-tab icon and PDF reports
* **FIDE** – optional FIDE ID and Standard / Rapid / Blitz ratings on students and staff (forms, profiles, lists, CSV, PDF; coach ratings also show on the website)
* **Website CMS** – programs, news posts, gallery, testimonials, FAQs (show/hide, ordering, images) and site settings (texts, contact info, socials, announcement bar, admissions on/off, Google map)
* **Enquiries** – inbox for the website contact & enroll forms: status, notes, CSV export, one-click "Create student"
* **Logins & passwords** – every account, admin password reset · **Activity log** · **My account** (change password)

## Code map
```
src/lib/      api.ts (all HTTP calls) · auth.tsx · types.ts · ui.tsx (icons, modal, toasts, forms) · charts.tsx · format.ts
src/site/     SiteLayout.tsx (header/footer/settings) · Home.tsx · Pages.tsx · parts.tsx (cards, enquiry form)
src/admin/    AdminApp.tsx (login, sidebar, routes) · one file per section
```
