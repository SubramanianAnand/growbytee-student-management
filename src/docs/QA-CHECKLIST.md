# QA checklist: Student Registration & Report Management System

Start: Account menu > Reset demo data. Keep the browser console open; expect no errors.
Mark each line Pass / Fail. For failures note the page, the step and what you saw.

## A. Sign-in and shell
- [Pass] A1 /login: empty submit shows field errors; wrong password shows a message; show/hide password works
- [Pass] A2 Demo credentials are visible; correct sign-in opens the Dashboard
- [Pass] A3 Opening /students while signed out redirects to /login
- [Pass] A4 Refreshing keeps you signed in; Sign out returns to /login
- [Pass] A5 Desktop: sidebar collapses and expands; active page is highlighted
- [Pass] A6 Mobile (375px): menu button opens the drawer; choosing a page closes it
- [Pass] A7 /nope shows "Page not found" with a link home
- [Pass] A8 Account menu: opens, Esc and outside click close it

## B. Dashboard
- [Pass] B1 Eight cards show: 10 students, 9 active, 2 new enquiries, 4 batches, 4 trainers, ₹2,67,000, ₹1,87,500, 67%
- [Pass] B2 All five charts draw and show tooltips
- [Pass] B3 Lists show data; "View all" links open the right page

## C. Student walk-ins
- [Pass] C1 Add enquiry: validation (mobile format, follow-up not before enquiry date); valid save adds a row and a toast
- [Pass] C2 Edit changes the row; View drawer shows all fields
- [Pass] C3 Status: "Move to ..." advances one step; "Convert to student" appears on Interested
- [Pass] C4 Delete asks for confirmation, then removes the row
- [Pass] C5 Search, each filter and Clear filters work; overdue badges show; sorting and pagination work

## D. Registration
- [Pass] D1 Student ID is auto-generated (STU-2026-00126 first)
- [Pass] D2 Required-field errors; duplicate mobile rejected; batch list follows the course; full batch rejected
- [Pass] D3 Photo preview works; over 300 KB rejected
- [Pass] D4 Save redirects to Students and the student is listed
- [Pass] D5 Convert from an enquiry pre-fills fields; saving sets the enquiry to Admission
- [Pass] D6 /registration?edit=<id> edits an existing student; bad ids show "not found"

## E. Students list and profile
- [Pass] E1 Search (name, ID, mobile, email), all filters, sorting, pagination
- [Pass] E2 Quick status change persists; Delete removes the student and their fees, attendance, tasks, assessments
- [Pass] E3 Profile: header, 8 cards, all 7 tabs open; timeline lists events newest first
- [Pass] E4 Aarav Sharma: progress 66%, classes 104 done / 53 pending, fees 30,000 paid / 25,000 pending

## F. Admission and fees
- [Pass] F1 Cards 4,54,500 / 2,67,000 / 1,87,500 / 1 overdue
- [Pass] F2 Payment cannot exceed the pending amount; next-payment date required while a balance remains
- [Pass] F3 Discount above the course fee is rejected; final fee cannot drop below the amount paid
- [Pass] F4 History drawer lists payments newest first; "Pay the full balance" marks the fee Paid
- [Pass] F5 Filters (status, course, mode, due date) and /fees?student=<id> work

## G. Batches
- [Pass] G1 Create: ID auto-generated (e.g. FS-JAN-01); trainer clash with the same days and overlapping time is rejected
- [Pass] G2 Capacity below active students rejected; course change with students rejected; end before start rejected
- [Pass] G3 Delete blocked while students are enrolled; empty batch deletes after confirmation
- [Pass] G4 Assign a student moves them to this batch and the seat counts update

## H. Employees and allocation
- [Pass] H1 Add employee gets EMP-011; duplicate email rejected
- [Pass] H2 Allocate: no duplicate active allocation; lead trainer cannot be allocated to own batch; Designer sees Batch only
- [Pass] H3 Deactivating someone with assignments is blocked; End allocation moves it to history
- [Pass] H4 Both tabs and their filters work

## I. Attendance
- [Pass] I1 Roster = active students who joined on or before the date; Mark all present; every student must be marked
- [Pass] I2 Saving the same class twice never creates duplicates; edit from History opens that class
- [Pass] I3 Future date blocked; off-day warning shows
- [Pass] I4 Cards, filters and per-student table agree (percent = present / marked)

## J. Class reports
- [Pass] J1 New report: required fields; task status appears only when tasks are written; attendees must be rated
- [Pass] J2 One report per batch and date; edit locks batch and date
- [Pass] J3 Saving updates Attendance too; View page shows attendance and ratings
- [Pass] J4 Awaiting-report banner appears after marking a class and disappears after writing the report
- [Pass] J5 Delete asks for confirmation and keeps the attendance

## K. Tasks
- [Pass] K1 Create for one student; due date before assigned date rejected
- [Pass] K2 Batch task creates one task per active student; edit with "apply to all" changes shared fields only
- [Pass] K3 Row status select updates immediately; overdue badges correct (Submitted is not overdue)
- [Pass] K4 Delete one or the whole assignment; all filters work

## L. Performance
- [Pass] L1 Overview table, filters and batch chart; "How scores are calculated" panel is accurate
- [Pass] L2 New assessment: four ratings required, calculated box and overall preview, one assessment per student per date
- [Pass] L3 Editing an old assessment keeps its stored attendance and task figures
- [Pass] L4 Radar, line chart and history list agree with the table

## M. Reports
- [Pass] M1 All ten tabs open; filters shown match each report; switching clears filters
- [Pass] M2 Every tab: Export CSV downloads only the filtered rows; amounts are plain numbers
- [Pass] M3 An empty date range shows empty states and disables Export
- [Pass] M4 Cross-checks: Admission, Fee, Pending fee and Fees page totals agree

## N. Header
- [Pass] N1 Search: students, batches, enquiries, employees; keyboard and mobile bar work
- [Pass] N2 Bell: badge and groups match the data; fixing an issue removes it

## O. Cross-module integrity
- [Pass] O1 New student appears in Students, Dashboard counts, batch seats and the Student report
- [Pass] O2 Payment changes Dashboard totals and the Pending fee report
- [Pass] O3 Attendance changes Dashboard attendance, profile attendance and the Attendance report
- [Pass] O4 Everything survives a page refresh; Reset demo data restores the originals

## P. Responsive and keyboard
- [Pass] P1 1280, 768 and 375 px: no page-level horizontal scroll; tables scroll inside their box
- [Pass] P2 Dialogs fit the screen and close with Esc and the backdrop
- [Pass] P3 Tab key reaches every control with a visible focus ring; forms submit with Enter
- [Pass] P4 Production build (npm run build + npm run preview) behaves the same as dev