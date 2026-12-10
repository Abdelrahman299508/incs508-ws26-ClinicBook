# AI use log

Course milestone rule: keep a complete log of AI use, in particular for prototype development.

## 30 November 2026 — Cursor agent (Grok)

**Asked for.** Build only the ClinicBook prototype. The requirements are the team spreadsheet `ClinicBook – Requirements R01–R15.xlsx` (R01–R15, features F1–F5). Other team members own the SRS and the rest of the submission.

**What was produced.** `M1/prototype/` (`index.html`, `styles.css`, `app.js`) and the run steps in `README.md`. The prototype is a local browser page with no libraries. Sign-in email and the 15-minute session message are simulated so each requirement can be shown without waiting or a mail server.

**How the spreadsheet was followed.**

- F1: a booking notification on the client’s preferred channel (Email, SMS, or In-app), timed against 3 seconds, plus a message 15 minutes before that client’s own session.
- F2: a day list of booked and free slots; staff see who booked; a cancellation marks the slot free and shows the update time against 3 seconds.
- F3: one client per slot, only one slot per client per week, and the book/cancel action is timed against 2 minutes.
- F4: a client sees their own name, email, university ID, and booking; other clients’ details are hidden; staff see only client name and slot.
- F5: client and staff sign in with a password, then an email code every time; the sign-in is timed against 2 minutes; five wrong passwords open a screen that says to contact university IT.

**Left for the other members.** The SRS text, the classification notes in the spreadsheet (“pick NFR or C”, “define the notification channels”, “consider swapping one F5 requirement”), team names, and the GitHub submission.

## 30 November 2026 — Copilot assistant

**Asked for.** Add features F1–F5 linked to business goals, include requirements R01–R15 under their features, check the feature and requirement links, and record this AI use.

**What was checked and changed.** Reviewed the existing SRS feature list and all fifteen requirement traceability rows. Made feature-to-business-goal links explicit in the Product Functions table and added a business-goal link for every requirement in the Traceability Table. The existing requirement statements, IDs, types, and fit criteria were retained.

**Limitations.** The requirement spreadsheet was not present in the repository, so the check verifies internal consistency against the existing SRS and its stated BG1–BG4 definitions; it does not independently validate the requirements against the spreadsheet or case-study source.

## 30 November 2026 — ChatGPT

**Team member:** Abdallah Mahmoud (16005009)

**Purpose.** Reviewed the prototype documentation against `M1/prototype/app.js`, checked repository documentation for implementation mismatches, and identified inconsistencies between the SRS and prototype behavior.

**What was produced.** A corrected prototype README covering reminder scheduling, booking persistence and same-browser tab synchronization, login timer start point, and five-minute OTP expiry. The root README limitations were also aligned with the prototype behavior. ChatGPT identified SRS statements that do not match the prototype; no SRS text was edited in this final correction pass.

**How it was verified.** The prototype descriptions were compared with the JavaScript implementation. The team must add any other AI interactions not listed here and ensure this log is a complete and accurate record. This entry does not replace disclosure to the instructor about any AI assistance involving SRS work.

## 10 December 2026 — Cursor agent (Grok)

**Team member:** Abdelrahman Hamdy (10005705)

**Asked for.** Implement Milestone 2 from the course brief: evolve the Milestone 1 SRS and prototype on a new branch, add one feature with at least five requirements, remove one existing feature and all of its requirements, tag every changed requirement, and keep the prototype in step with the SRS.

**What was used.** The Milestone 2 brief (the four task screenshots) and the files already on branch `Itr1`: `M1/SRS.md` version 1.1 and `M1/prototype/`. No other course files were searched for.

**What was produced.** Branch `Itr2`. `M2/SRS.md` (version 1.2) removes F4 Own booking information and keeps R10, R11 and R12 with the `[deleted]` tag. R05 and R09 are `[modified]` because they cited those deleted requirements. F6 Recover a lost slot adds R16–R20 with the `[new]` tag. `M2/prototype/` frees a slot when a no-show is recorded, keeps the no-show on the original patient's list, sends a MediDesk release, and lets another patient book the slot under the existing weekly limit. `README.md` was not edited. `M1/` was not edited. Branch `Itr1` was not changed.

**How it was checked.** The requirement lines were checked for the tag format. The prototype was exercised in the browser: mark a no-show, confirm the slot is free, confirm the original patient still sees No-show, and book the recovered slot as another patient.

