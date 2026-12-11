# ClinicBook – Prototype

## 1. Project Overview

ClinicBook is a front-end prototype of an online appointment booking system for the University Health Center (UHC).

The prototype demonstrates the Milestone 2 Software Requirements Specification (`M2/SRS.md`, version 1.2). Feature F4 is removed. Feature F6 recovers a slot after a no-show.

| Feature | Description | Requirements |
|---|---|---|
| F1 | Send notification | R01, R02, R03 |
| F2 | Dashboard of reserved and empty slots | R04, R05, R06 |
| F3 | Book or cancel a slot | R07, R08, R09 |
| F4 | Own booking information | Removed. R10, R11, R12 are deleted |
| F5 | Log in based on role | R13, R14, R15, R21 |
| F6 | Recover a lost slot | R16, R17, R18, R19, R20 |

This is a demonstration prototype, not a production system. It simulates the university account service, MediDesk and the notification channels. Booking data and the MediDesk stub are stored locally in the browser using `localStorage`; other application state is held in memory.

## 2. Project Structure

```text
prototype/
├── index.html
├── app.js
├── styles.css
└── README.md
```

- `index.html`: Main application page.
- `app.js`: Application logic, demonstration accounts, booking operations, notifications, and login behavior.
- `styles.css`: Application layout and styling.
- `README.md`: Setup instructions and demonstration guide.

## 3. Requirements and Setup

### Requirements

- A modern web browser such as Google Chrome, Microsoft Edge, Firefox, or Safari.
- Python 3 is optional and is only needed if the local HTTP server method is used.

No dependencies, package installation, or build process are required.

### Method 1: Open directly

1. Open the prototype folder.
2. Double-click `index.html`.
3. The ClinicBook sign-in page should appear.

### Method 2: Run using a local HTTP server

If the browser does not load the application correctly when opening the file directly:

1. Open a terminal or command prompt inside the prototype folder.
2. Run one of the following commands:

**Windows:**
```bash
py -m http.server 8765
```

**Linux / macOS:**
```bash
python3 -m http.server 8765
```

3. Open the following address in your browser:

`http://127.0.0.1:8765/`

To stop the server, return to the terminal and press `Ctrl + C`.

## 4. Demonstration Accounts

| User | Email | Role |
|---|---|---|
| Enrolled student | student@uhc.demo | Patient |
| University employee | employee@uhc.demo | Patient |
| Jana Novak | jana.novak@uhc.demo | Reception staff |
| Dr. Amira Hassan | amira.hassan@uhc.demo | General physician |
| Omar Fahmy | omar.fahmy@uhc.demo | Nurse |
| Dr. Lukas Weber | lukas.weber@uhc.demo | Psychologist |

**Password for all accounts:** `clinicbook`

Selecting an account on the sign-in page fills the form. "Continue to university sign-in" simulates the hand-over to the university account service.

## 5. Initial Demonstration Data

- Three days are generated: tomorrow, the day after, and the day one week after tomorrow (a different calendar week).
- Four slots per day: 09:00 general physician, 10:00 nurse, 11:00 psychologist (counselling), 12:00 general physician.
- The university employee already holds the 10:00 slot on the first day.
- The 12:00 slot on the first day is already blocked in the MediDesk stub.
- Data is kept in `localStorage`, so it survives a reload in the same browser. It is reset automatically when the generated days change. To reset by hand, clear the site's local storage.

Open two browser tabs on the same page to see changes appear in the other tab (R04). The prototype refreshes from storage every 5 seconds.

## 6. Requirement Demonstration Guide

### F1 – Send Notification

**R01 – Reminder BR3 before the appointment (24 h)**
1. Sign in as a patient, book a slot on the third day, and open Notifications. A reminder is scheduled automatically (it fires only while the page is open).
2. Open My bookings and select "Send reminder now (demo)" to see the reminder immediately.
3. Book a slot on the first day: the banner states that no reminder is scheduled because the appointment is less than 24 h away (the error case of R01).

**R02 – Confirmation within 3 seconds**: book a slot and open Notifications; the measured time is shown.

**R03 – Preferred channel**: in My bookings choose Email or In-app, then book. The confirmation and the reminder show that channel. SMS is not offered (fixed budget).

### F2 – Dashboard

**R04 – Update without reload**: open two tabs, sign in as a patient in one and as reception in the other. Book or cancel in the first; the schedule in the second changes within 5 seconds without reload.

**R05 – Role-scoped views and data limits**: compare the patient Day slots view (state only, no names), the reception schedule (all clinicians; a booked slot shows name and university ID, not the appointment type) and the psychologist schedule (only the counselling slots, with the appointment type). This is the rule that used to be split across R05, R11 and R12.

**R06 – MediDesk**
1. As a patient, open the first day: the 12:00 slot is "Unavailable (MediDesk)" and has no Book button.
2. As reception, open MediDesk link: each booking, change, cancellation and no-show release appears in the log.
3. Select "Simulate MediDesk outage". As a patient, booking or changing is refused with "temporarily unavailable". Cancelling works and is queued; reconnecting sends it.

### F3 – Book, Change, Cancel

**R07 – Book, cancel, one booker, weekly limit**
1. Sign in as `student@uhc.demo`, book a slot on the first day, then try a second slot on the first or second day: it is refused with a message naming your existing appointment. A slot on the third day (next week) can be booked.
2. Cancel from My bookings; the slot is free again.
3. Slots already booked have no Book button. A "slot no longer available" refusal appears if the slot was taken in another tab since the page last refreshed.

**R08 – Change appointment**: in My bookings select "Change appointment", then "Move here" on another free slot. The old slot is freed only after the new one is confirmed; a new confirmation is sent. A change that would break a rule is refused and the old appointment stays.

**R09 – Late cancellation and no-show**
1. Cancel or change an appointment on the first day (less than 12 h away from the current time, or any time if the demo runs late in the day): the status in My bookings reads "Late cancellation".
2. As reception or the assigned clinician, select "Mark no-show" on a booked slot. The patient's My bookings shows "No-show". A clinician cannot mark another clinician's slot. Freeing that slot is F6, not this requirement.

### F4 – Removed

R10, R11 and R12 are deleted. Do not demonstrate them as a feature. Patients still open My bookings because R14 lets them view their own data, R03 needs the channel, and R09 and R17 keep the status list. Other patients stay hidden, and staff still see only name, university ID and slot, because that limit is now R05.

### F6 – Recover a lost slot

The university employee already holds 10:00 on the first day. Use a fresh browser profile, or clear site data, so that booking is still there.

**R16 – The slot becomes free**
1. Sign in as Jana Novak and select "Mark no-show" on the employee's 10:00 slot.
2. The banner says the slot was recovered. The schedule shows that slot as Free.

**R17 – The no-show record stays**
1. On the reception schedule, the same row stays Free and shows "No-show record: University employee, E-2044". It does not show an email or a reason.
2. Sign in as `employee@uhc.demo` and open My bookings. The 10:00 row still says No-show.
3. Sign in as `student@uhc.demo` and open the first day. The 10:00 slot says Free and does not name the employee.

**R18 – No clinical note**: the no-show button, the patient row, the staff record and the MediDesk release have no field for a reason, a diagnosis, or a clinical note.

**R19 – Booked like any other free slot**
1. As the student, book 09:00 on the first day, then try to book the recovered 10:00 slot. It is refused because of the weekly limit, and 10:00 stays free.
2. Cancel 09:00, then book 10:00. The booking succeeds and Notifications shows a confirmation timed against 3 seconds.

**R20 – MediDesk release**
1. As Jana, open MediDesk link. The log has one `release` for the 10:00 slot and no clinical note.
2. Select "Simulate MediDesk outage", mark a no-show on another booked slot, and see the queue count rise. Reconnect. The queued release appears in the log.
3. The first day's 12:00 slot is blocked in MediDesk and stays Unavailable with no Book button. A recovered slot does not override that kind of block.

### F5 – Log In Based on Role

**R13 – University account login**: sign in with a demonstration account. ClinicBook never stores the password (the demo password is a constant used by the simulated service).

**R21 – Rejected account**: enter a wrong email or password. The sign-in is refused and the "Contact the IT department" panel is shown.

**R14 – Role-based access**: each role gets its own navigation (patients: Day slots, My bookings, Notifications; reception: Schedule, MediDesk link; clinicians: Schedule). Actions and views are checked against the role table in `app.js`.

**R15 – Automatic log-out**: select "Simulate idle time". The real timer is 15 minutes without clicks or typing.

## 7. Important Prototype Limitations

1. **Simulated services:** the university account service, MediDesk and the email/in-app channels are simulated; nothing is sent anywhere.
2. **Front-end only:** role checks (R14), privacy limits (R05, R18) and no-show permissions run in the browser; there is no backend authorization.
3. **No shared database:** data lives in `localStorage` of one browser. Tabs refresh within 5 seconds; browsers and users are not synchronized, so two real users booking the same slot at once cannot be shown.
4. **MediDesk:** a blocked slot, an outage, and a queued cancellation or no-show release are simulated. Conflicts that arise in MediDesk after a booking (R06 c) are not. The seeded booked slot is not also blocked, so the "MediDesk block wins after a no-show" branch is in `markNoShow` and is shown by the 12:00 slot staying unbookable.
5. **Reminders:** scheduled while the page is open; the demo button sends one immediately.
6. **No-show timing:** the demo allows marking a no-show on future slots (`DEMO_SKIP_START_CHECK` in `app.js`); the SRS requires "after the start".
7. **Idle time:** shortened with a button for the demo.
8. **Schedule:** three seeded days, four slots per day. Business-rule values (12 h, 24 h, 15 min) are drafts from SRS 5.5.

## 8. Final Notes

- Use the demonstration accounts and password provided in Section 4.
- The application is intended for Milestone 2 evaluation and is not a production-ready healthcare system.
- Run this copy from `M2/prototype/`. The Milestone 1 copy in `M1/prototype/` is unchanged.
