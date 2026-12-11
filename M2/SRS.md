## 2. Overall Description

### 2.1 Product Perspective
ClinicBook is a **new web application**. It adds online booking next to the phone and walk-in options the UHC already has. It does not replace MediDesk: the two work together, and R06 defines how they stay consistent. The technical interface of the real MediDesk is not yet defined (see 3.3 and TBD-2).

```mermaid
flowchart LR
    P[Patient<br/>student / employee] -->|book, change, cancel, view own data| CB[ClinicBook]
    R[Reception staff] -->|view schedule, mark no-show| CB
    C[Clinician<br/>physician / nurse / psychologist] -->|view own schedule, mark no-show| CB
    CB <-->|appointments sync, R06 - simulated in prototype| MD[(MediDesk)]
    CB -->|single sign-on, R13 - simulated| UA[University account service]
    CB -->|confirmations, reminders| MS[Email / in-app notification]
    MS --> P
```

### 2.2 Product Functions
| Feature | Summary | Business goals | Requirements |
|---|---|---|---|
| F1 – Send notification | Booking confirmation and reminder via the patient's preferred channel | BG2 – reduce missed appointments | R01, R02, R03 |
| F2 – Dashboard of reserved and empty slots | Role-scoped view of booked/free slots, kept current and consistent with MediDesk | BG1 – reduce reception phone-booking time; BG3 – enable booking without calling | R04, R05, R06 |
| F3 – Book or cancel a slot | Self-service booking, cancellation and changing; weekly limit; late-cancellation and no-show recording | BG1, BG2, BG3 | R07, R08, R09 |
| F4 – Own booking information | Removed in Milestone 2. Not a separate function in the case scope. Its requirements are tagged deleted | — | R10, R11, R12 (deleted) |
| F5 – Log in based on role | Login with the university account; access limited by role; automatic log-out | BG3; BG4 – protect patient confidentiality | R13, R14, R15, R21 |
| F6 – Recover a lost slot | After a no-show is recorded, the slot becomes free for another patient; the no-show record stays; MediDesk is told | BG2 – reduce missed appointments | R16, R17, R18, R19, R20 |

**Coverage of the case scope.** Booking, cancelling and *changing* appointments are covered by R07 and R08; late cancellation and no-shows by R09; giving a missed slot back to another patient by F6; MediDesk by R06 and R20; login with existing university accounts by R13; role-specific visibility and the data each role may see by R05 and R14.

**Ranking** by importance for the business goals: F3 comes first because it is the main service. F5 is second, since nothing can be used without logging in and it protects health data. Then F6 (a missed appointment must not leave the slot unused), F1 (fewer missed appointments) and F2 (less work for reception, consistency with MediDesk). F3, F5, F6 and F1 are *High* priority; F2 is *Medium*. F4 is removed.

**Why F4 is removed.** The case scope lists booking, changing, cancelling, viewing slots, reminders, and the reception and clinician schedules. It does not list a separate “own booking information” function. Patients still view their own data under R14, and the privacy limits stay in R05 and R18, so BG4 is still covered. F4 was the lowest-ranked feature.

**Why F6 is added.** The case problem is that missed appointments become lost slots (BG2). R09 records a no-show and does not return the slot. F6 returns it, without inventing a penalty (TBD-3).

### 2.3 User Classes and Characteristics
| User class | Description | Importance |
|---|---|---|
| **Patient** | Student or university employee; books, changes, cancels, views own appointments; occasional use, no training | Highest |
| **Reception staff** | Manages the day's schedule for all clinicians; frequent use; sees patient name, university ID and slot only (R05) | High |
| **General physician** | Clinician; sees only own slots (R05); frequent use | High |
| **Nurse** | Clinician; sees only own slots (R05); frequent use | High |
| **Psychologist** | Clinician; sees only own slots (R05). Counselling is extra sensitive, so no other clinician may see these bookings | High |
| **IT department** | Handles university-account problems; no role inside ClinicBook in release 1.0 | Low |

General physicians, nurses and psychologists are collectively called **clinicians**; each is a separate role so that visibility can follow the clinician (R05, R14).

### 2.4 Operating Environment
Modern desktop and mobile web browsers (current Chrome, Firefox, Safari, Edge) against a web server with a database. The prototype runs locally on a developer machine. External services (university login, MediDesk, email) are simulated in the prototype.

### 2.5 Design and Implementation Constraints
- **University login**: users authenticate with their existing university account (R13). Simulated in the prototype.
- **Health data**: appointment data is health-related and personal data under GDPR; access must be minimal (R05, R14, R18).
- **Fixed budget**: the project must fit the university's fixed financial-year budget. The amount is not stated in the supplied case study; no numeric budget is assumed. Because a paid SMS gateway cannot be assumed to fit, release 1.0 notifies by email and in-app only (R03); SMS is an optional extension if funded (TBD-1).
- **MediDesk**: MediDesk is the UHC's existing practice-management system for medical records and clinician calendars. ClinicBook works with it and does not replace it (R06). The technical interface, data format and exchange mechanism are not specified in the supplied case study (TBD-2).
- Milestone 1 was delivered on 30 November 2026. This revision is the Milestone 2 update of the same SRS.

### 2.6 User Documentation
A README with run and demo instructions for the prototype, and short in-app help text on the booking and login screens. No printed manual.

### 2.7 Assumptions and Dependencies
- A1: Every patient has a university account and a university email address.
- A2: Appointment types, durations, opening hours and the consequences of late cancellations and no-shows are to be defined by UHC (TBD-3). A late cancellation or no-show is *recorded* by ClinicBook (R09); what follows from it is not decided.
- A3: "Week" means calendar week Monday–Sunday (used by BR1).
- A4: The patient's preferred channel is chosen in their profile from the channels in 3.4; default is email.
- A5: Network and email providers are available; delivery by those providers is outside ClinicBook's timing guarantees (this applies to R01 and R02 alike).
- A6: The university account service tells ClinicBook who the user is and which role they have (R13); account lock-out after failed attempts is handled by that service.
- D1: Depends on the university account service and MediDesk for production use.
