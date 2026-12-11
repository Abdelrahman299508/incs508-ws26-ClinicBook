/* ClinicBook prototype (SRS version 1.2, Milestone 2)
   Active requirements: R01–R09 and R13–R21. F4 (R10–R12) is removed.
   F6 recovers a slot after a no-show. The university account service,
   MediDesk and the notification channels are simulated. No network calls. */

const PASSWORD = "clinicbook";
const CHANNELS = ["Email", "In-app"];
const BOOKINGS_KEY = "clinicbook-demo-bookings-v2";
const MEDIDESK_KEY = "clinicbook-medidesk-stub-v1";

// Business rules (SRS 5.5)
const BR1_PER_WEEK = 1;                    // appointments per patient per calendar week
const BR2_MS = 12 * 60 * 60 * 1000;        // cancellation / change deadline (draft)
const BR3_MS = 24 * 60 * 60 * 1000;        // reminder lead time (draft)
const BR4_MS = 15 * 60 * 1000;             // inactivity log-out (draft)
const POLL_MS = 5000;                      // dashboard refresh (R04: <= 10 s)
// Demo only: lets a no-show be marked on future demo slots (R09 says "after the start").
const DEMO_SKIP_START_CHECK = true;

const USERS = [
  { id: "student", name: "Enrolled student", role: "patient", email: "student@uhc.demo", universityId: "S-1001", channel: "Email", initials: "ES" },
  { id: "employee", name: "University employee", role: "patient", email: "employee@uhc.demo", universityId: "E-2044", channel: "In-app", initials: "UE" },
  { id: "jana", name: "Ms. Jana Novak", role: "reception", email: "jana.novak@uhc.demo", universityId: "", channel: "Email", initials: "JN" },
  { id: "physician", name: "Dr. Amira Hassan", role: "physician", email: "amira.hassan@uhc.demo", universityId: "", channel: "Email", initials: "AH" },
  { id: "nurse", name: "Nurse Omar Fahmy", role: "nurse", email: "omar.fahmy@uhc.demo", universityId: "", channel: "Email", initials: "OF" },
  { id: "psychologist", name: "Dr. Lukas Weber", role: "psychologist", email: "lukas.weber@uhc.demo", universityId: "", channel: "Email", initials: "LW" }
];

const ROLE_LABEL = { patient: "Patient", reception: "Reception staff", physician: "General physician", nurse: "Nurse", psychologist: "Psychologist" };
const TYPE_LABEL = { physician: "General consultation", nurse: "Nursing visit", psychologist: "Counselling" };
const STATUS_LABEL = { booked: "Booked", cancelled: "Cancelled", "late-cancelled": "Late cancellation", "no-show": "No-show" };
const SLOT_DEFS = [
  { time: "09:00", clinicianId: "physician" },
  { time: "10:00", clinicianId: "nurse" },
  { time: "11:00", clinicianId: "psychologist" },
  { time: "12:00", clinicianId: "physician" }
];

// R14: every role has its own functions and views. All actions below check this table.
const ROLE_RULES = {
  patient: { views: ["slots", "mine", "notices"], can: ["book", "cancel", "change", "view-slots"] },
  reception: { views: ["schedule", "medidesk"], can: ["view-all", "mark-noshow", "medidesk"] },
  physician: { views: ["schedule"], can: ["view-own", "mark-noshow"] },
  nurse: { views: ["schedule"], can: ["view-own", "mark-noshow"] },
  psychologist: { views: ["schedule"], can: ["view-own", "mark-noshow"] }
};

const VIEW_REQS = {
  signin: ["R13", "R21"],
  slots: ["R04", "R05", "R06", "R07", "R08", "R14", "R19"],
  mine: ["R01", "R03", "R07", "R08", "R09", "R14", "R17"],
  notices: ["R01", "R02", "R03"],
  schedule: ["R04", "R05", "R09", "R14", "R16", "R17", "R18"],
  medidesk: ["R06", "R14", "R20"]
};

const state = {
  view: "signin",
  userId: null,
  days: [],
  slots: [],
  bookings: [],
  nextBookingId: 1,
  medi: { blocked: [], records: [], queue: [], outage: false },
  notices: [],
  dayIndex: 0,
  login: { email: "", password: "" },
  rejected: false,
  changing: false,
  notice: null,
  reminderTimers: {},
  idleTimer: null,
  nextId: 1,
  lastSnapshot: ""
};

const app = document.getElementById("app");

/* ---------- helpers ---------- */

function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

function uid(prefix) {
  const id = `${prefix}-${state.nextId}`;
  state.nextId += 1;
  return id;
}

function dayKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDay(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

function weekKey(day) {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return dayKey(date);
}

function userById(id) { return USERS.find((item) => item.id === id) || null; }
function currentUser() { return userById(state.userId); }
function slotById(id) { return state.slots.find((item) => item.id === id) || null; }
function slotLabel(slot) { return `${formatDay(slot.day)} · ${slot.time} · ${TYPE_LABEL[slot.clinicianId]}`; }
function startOf(slot) { return new Date(`${slot.day}T${slot.time}:00`).getTime(); }
function secondsSince(t0) { return (performance.now() - t0) / 1000; }
function hours(ms) { return `${ms / 3600000} h`; }

function formatSpan(seconds) {
  const ms = seconds * 1000;
  if (ms < 1) return "under 1 ms";
  if (ms < 1000) return `${ms.toFixed(1)} ms`;
  return `${seconds.toFixed(2)} s`;
}

function can(user, permission) {
  return Boolean(user && ROLE_RULES[user.role] && ROLE_RULES[user.role].can.includes(permission));
}

function allowedViews(user) {
  return user ? ROLE_RULES[user.role].views : [];
}

function refuse(title, body) {
  setBanner(title, body);
  render();
}

function setBanner(title, body) { state.notice = { title, body }; }

/* ---------- data: slots, bookings, MediDesk stub ---------- */

function buildSlots() {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  // tomorrow, the day after, and one week after tomorrow (a different calendar week)
  state.days = [1, 2, 8].map((offset) => {
    const date = new Date(today);
    date.setDate(today.getDate() + offset);
    return dayKey(date);
  });
  state.slots = [];
  state.days.forEach((day) => {
    SLOT_DEFS.forEach((def) => {
      state.slots.push({ id: `${day}_${def.time}`, day, time: def.time, clinicianId: def.clinicianId });
    });
  });
}

function defaultBookings() {
  return {
    days: state.days,
    nextBookingId: 2,
    bookings: [{ id: "b-1", slotId: `${state.days[0]}_10:00`, patientId: "employee", status: "booked" }]
  };
}

function defaultMedi() {
  // A slot already taken in MediDesk (for example a clinician's meeting): R06 b.
  return { days: state.days, blocked: [`${state.days[0]}_12:00`], records: [], queue: [], outage: false };
}

function readStore(key, fallback) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (saved && JSON.stringify(saved.days) === JSON.stringify(state.days)) return saved;
  } catch (error) {
    console.warn("ClinicBook could not read demo data:", error);
  }
  return fallback();
}

function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn("ClinicBook could not save demo data:", error);
  }
}

function loadData() {
  const b = readStore(BOOKINGS_KEY, defaultBookings);
  state.bookings = b.bookings;
  state.nextBookingId = b.nextBookingId;
  const m = readStore(MEDIDESK_KEY, defaultMedi);
  state.medi = { blocked: m.blocked, records: m.records, queue: m.queue, outage: m.outage };
  state.lastSnapshot = snapshot();
}

function snapshot() {
  return JSON.stringify([state.bookings, state.medi]);
}

function persist() {
  writeStore(BOOKINGS_KEY, { days: state.days, bookings: state.bookings, nextBookingId: state.nextBookingId });
  writeStore(MEDIDESK_KEY, { days: state.days, ...state.medi });
  state.lastSnapshot = snapshot();
}

function activeBookingForSlot(slotId) {
  return state.bookings.find((item) => item.slotId === slotId && item.status === "booked") || null;
}

function activeBookingsOf(patientId) {
  return state.bookings.filter((item) => item.patientId === patientId && item.status === "booked");
}

function slotState(slot) {
  if (state.medi.blocked.includes(slot.id)) return "unavailable";
  return activeBookingForSlot(slot.id) ? "booked" : "free";
}

/* ---------- MediDesk link (R06) ---------- */

function mediLog(action, slot, patient, note) {
  state.medi.records.unshift({
    at: new Date().toLocaleTimeString("en-GB"),
    action,
    slot: slotLabel(slot),
    patientRef: patient ? patient.universityId : "",
    note: note || ""
  });
  state.medi.records = state.medi.records.slice(0, 12);
}

function sendToMediDesk(action, slot, patient) {
  if (state.medi.outage) {
    state.medi.queue.push({ action, slotId: slot.id, patientId: patient.id });
    mediLog(action, slot, patient, "MediDesk unreachable: queued");
    return;
  }
  mediLog(action, slot, patient, "sent");
}

function flushQueue() {
  const queued = state.medi.queue;
  state.medi.queue = [];
  queued.forEach((item) => {
    const slot = slotById(item.slotId);
    if (slot) mediLog(item.action, slot, userById(item.patientId), "sent after reconnect");
  });
}

function mediUnavailableMessage() {
  return ["MediDesk is temporarily unavailable", "New bookings and changes are paused until the connection returns. Cancelling still works and is sent to MediDesk afterwards."];
}

/* ---------- booking rules (R07, R08, R09) ---------- */

function bookingError(user, slot, ignoreBookingId) {
  if (state.medi.outage) return mediUnavailableMessage();
  const status = slotState(slot);
  if (status === "unavailable") return ["That slot is unavailable", "It is already taken or blocked in MediDesk, so it cannot be booked here."];
  if (status === "booked") return ["Slot no longer available", "Someone else booked this slot first. The other person's details are not shown. Please pick another slot."];
  const week = weekKey(slot.day);
  const existing = activeBookingsOf(user.id).filter((item) => item.id !== ignoreBookingId && weekKey(slotById(item.slotId).day) === week);
  if (existing.length >= BR1_PER_WEEK) {
    return ["You already have an appointment this week", `Your existing appointment is ${slotLabel(slotById(existing[0].slotId))}. Cancel or change it first (one appointment per calendar week).`];
  }
  return null;
}

function notify(user, kind, title, body, started) {
  state.notices.unshift({
    id: uid("note"), userId: user.id, channel: user.channel, kind, title, body,
    sentSeconds: secondsSince(started)
  });
}

function book(slotId) {
  const user = currentUser();
  const slot = slotById(slotId);
  if (!can(user, "book")) return refuse("Not allowed", "Your role cannot book appointments.");
  if (!slot) return;
  const started = performance.now();
  loadFromOtherTab();
  const problem = bookingError(user, slot, null);
  if (problem) return refuse(problem[0], problem[1]);
  const booking = { id: `b-${state.nextBookingId}`, slotId: slot.id, patientId: user.id, status: "booked" };
  state.nextBookingId += 1;
  state.bookings.push(booking);
  sendToMediDesk("booking", slot, user);
  persist();
  const reminderScheduled = scheduleReminder(booking);
  notify(user, "booking", "Booking confirmed", `Your appointment is confirmed: ${slotLabel(slot)}.`, started);
  state.view = "notices";
  setBanner("Appointment booked", `The dashboard shows this slot as booked. Confirmation sent on ${user.channel}. ${reminderScheduled ? `A reminder is scheduled ${hours(BR3_MS)} before the start.` : `No reminder is scheduled because the appointment starts in less than ${hours(BR3_MS)}.`}`);
  render();
}

function cancelBooking(booking, byChange) {
  const slot = slotById(booking.slotId);
  const late = startOf(slot) - Date.now() < BR2_MS;
  booking.status = late ? "late-cancelled" : "cancelled";
  clearReminder(booking.id);
  return late;
}

function cancel(bookingId) {
  const user = currentUser();
  if (!can(user, "cancel")) return refuse("Not allowed", "Your role cannot cancel patient appointments.");
  loadFromOtherTab();
  const booking = state.bookings.find((item) => item.id === bookingId);
  if (!booking || booking.patientId !== user.id || booking.status !== "booked") return refuse("Not allowed", "You can cancel only your own active appointment.");
  const started = performance.now();
  const slot = slotById(booking.slotId);
  const late = cancelBooking(booking);
  sendToMediDesk("cancellation", slot, user);
  persist();
  notify(user, "cancel", "Cancellation confirmed", `${slotLabel(slot)} was cancelled${late ? " (late cancellation)" : ""}.`, started);
  state.view = "slots";
  setBanner("Slot marked free", `${slotLabel(slot)} is free again on the dashboard.${late ? ` It was cancelled less than ${hours(BR2_MS)} before the start, so it is recorded as a late cancellation.` : ""}${state.medi.outage ? " MediDesk is unreachable; the cancellation is queued." : ""}`);
  render();
}

function startChange() {
  const user = currentUser();
  if (!can(user, "change")) return refuse("Not allowed", "Your role cannot change appointments.");
  if (!activeBookingsOf(user.id).length) return refuse("Nothing to change", "You have no active appointment.");
  state.changing = true;
  state.view = "slots";
  setBanner("Choose the new slot", "Pick a free slot and select \"Move here\". Your current slot is released only after the new one is confirmed.");
  render();
}

function stopChange() {
  state.changing = false;
  state.notice = null;
  render();
}

function changeTo(slotId) {
  const user = currentUser();
  if (!can(user, "change")) return refuse("Not allowed", "Your role cannot change appointments.");
  const slot = slotById(slotId);
  loadFromOtherTab();
  const old = activeBookingsOf(user.id)[0];
  if (!old || !slot) return;
  const started = performance.now();
  const problem = bookingError(user, slot, old.id);
  if (problem) return refuse(`${problem[0]}. Your current appointment is unchanged`, problem[1]);
  const oldSlot = slotById(old.slotId);
  const late = cancelBooking(old, true);
  const booking = { id: `b-${state.nextBookingId}`, slotId: slot.id, patientId: user.id, status: "booked" };
  state.nextBookingId += 1;
  state.bookings.push(booking);
  sendToMediDesk("change", slot, user);
  persist();
  scheduleReminder(booking);
  notify(user, "booking", "Appointment changed", `Your appointment moved from ${slotLabel(oldSlot)} to ${slotLabel(slot)}.`, started);
  state.changing = false;
  state.view = "notices";
  setBanner("Appointment changed", `The old slot is free and the new one is booked.${late ? ` The change was made less than ${hours(BR2_MS)} before the old start, so the old slot is recorded as a late cancellation.` : ""}`);
  render();
}

function noShowRecordsForSlot(slotId) {
  return state.bookings.filter((item) => item.slotId === slotId && item.status === "no-show");
}

function markNoShow(bookingId) {
  const user = currentUser();
  if (!can(user, "mark-noshow")) return refuse("Not allowed", "Your role cannot mark no-shows.");
  loadFromOtherTab();
  const booking = state.bookings.find((item) => item.id === bookingId);
  const slot = booking && slotById(booking.slotId);
  if (!booking || booking.status !== "booked") return;
  if (user.role !== "reception" && slot.clinicianId !== user.id) return refuse("Not allowed", "A clinician can mark only appointments in their own slots.");
  if (!DEMO_SKIP_START_CHECK && Date.now() < startOf(slot)) return refuse("Too early", "A no-show can be marked only after the appointment has started.");
  const patient = userById(booking.patientId);
  booking.status = "no-show";
  clearReminder(booking.id);
  sendToMediDesk("release", slot, patient);
  persist();
  const blocked = state.medi.blocked.includes(slot.id);
  const releaseNote = state.medi.outage ? "MediDesk is unreachable; the release is queued (R20)." : "The release was sent to MediDesk (R20).";
  if (blocked) {
    setBanner("No-show recorded", `${slotLabel(slot)} stays unavailable because MediDesk still has it blocked (R20). ${patient.name} still has a no-show on their own list (R17). No reason for the visit is stored (R18). ${releaseNote}`);
  } else {
    setBanner("Slot recovered", `${slotLabel(slot)} is free for another patient (R16). ${patient.name} still has a no-show on their own list (R17). No reason for the visit is stored (R18). ${releaseNote}`);
  }
  render();
}

/* ---------- reminders (R01) ---------- */

function clearReminder(bookingId) {
  if (state.reminderTimers[bookingId]) {
    clearTimeout(state.reminderTimers[bookingId]);
    delete state.reminderTimers[bookingId];
  }
}

function sendReminder(booking) {
  const patient = userById(booking.patientId);
  const slot = slotById(booking.slotId);
  const exists = state.notices.some((item) => item.kind === "reminder" && item.bookingId === booking.id);
  if (exists) return false;
  state.notices.unshift({
    id: uid("note"), userId: patient.id, bookingId: booking.id, channel: patient.channel, kind: "reminder",
    title: "Reminder: your appointment is coming up",
    body: `${slotLabel(slot)}. This reminder is only for your own appointment.`, sentSeconds: 0
  });
  return true;
}

function scheduleReminder(booking) {
  const slot = slotById(booking.slotId);
  const delay = startOf(slot) - BR3_MS - Date.now();
  if (!Number.isFinite(delay) || delay <= 0) return false; // booked less than BR3 ahead: no reminder
  clearReminder(booking.id);
  state.reminderTimers[booking.id] = setTimeout(() => {
    delete state.reminderTimers[booking.id];
    const current = state.bookings.find((item) => item.id === booking.id);
    if (current && current.status === "booked") {
      sendReminder(current);
      if (state.view === "notices") render();
    }
  }, delay);
  return true;
}

function reminderNow(bookingId) {
  const user = currentUser();
  const booking = state.bookings.find((item) => item.id === bookingId);
  if (!user || !booking || booking.patientId !== user.id || booking.status !== "booked") return;
  const sent = sendReminder(booking);
  state.view = "notices";
  setBanner(sent ? "Reminder delivered" : "Reminder already received", sent
    ? `Sent on your preferred channel, ${user.channel}. In this prototype the clock is moved forward so you do not have to wait ${hours(BR3_MS)}.`
    : "You already have the reminder for this appointment.");
  render();
}

function setChannel(channel) {
  const user = currentUser();
  if (!user || user.role !== "patient" || !CHANNELS.includes(channel)) return;
  user.channel = channel;
  setBanner("Preferred channel saved", `Confirmations and reminders will use ${channel}.`);
  render();
}

/* ---------- session (R13, R15) ---------- */

function resetIdle() {
  clearTimeout(state.idleTimer);
  if (state.userId) state.idleTimer = setTimeout(idleLogout, BR4_MS);
}

function idleLogout() {
  if (!state.userId) return;
  signOut();
  setBanner("You were logged out", `There was no activity for ${BR4_MS / 60000} minutes. Please sign in again.`);
  render();
}

function signOut() {
  clearTimeout(state.idleTimer);
  state.userId = null;
  state.login = { email: "", password: "" };
  state.rejected = false;
  state.changing = false;
  state.notice = null;
  state.view = "signin";
  render();
}

function submitSignIn() {
  readFields();
  const email = state.login.email.trim().toLowerCase();
  const account = USERS.find((item) => item.email === email);
  // Simulated university account service: it checks the credentials and supplies the role.
  if (!account || state.login.password !== PASSWORD) {
    state.rejected = true;
    setBanner("The university account service did not accept this sign-in", "Check your university email and password. If your account is locked, contact the IT department.");
    render();
    return;
  }
  state.rejected = false;
  state.userId = account.id;
  state.login = { email: "", password: "" };
  state.view = allowedViews(account)[0];
  state.changing = false;
  setBanner(`Signed in as ${ROLE_LABEL[account.role]}`, "Identity and role were supplied by the university account service (simulated).");
  resetIdle();
  render();
}

function readFields() {
  const email = document.getElementById("email");
  const password = document.getElementById("password");
  if (email) state.login.email = email.value;
  if (password) state.login.password = password.value;
}

function go(view) {
  const user = currentUser();
  if (!allowedViews(user).includes(view)) return refuse("Not allowed", "Your role cannot open that screen.");
  state.view = view;
  state.changing = false;
  render();
}

function toggleOutage() {
  const user = currentUser();
  if (!can(user, "medidesk")) return refuse("Not allowed", "Only reception staff can use the MediDesk link panel.");
  state.medi.outage = !state.medi.outage;
  if (!state.medi.outage) flushQueue();
  persist();
  setBanner(state.medi.outage ? "MediDesk outage simulated" : "MediDesk reconnected", state.medi.outage
    ? "New bookings and changes are now refused; cancellations and no-show releases are queued."
    : "Queued cancellations and no-show releases were sent to MediDesk in order.");
  render();
}

/* ---------- refresh from other tabs (R04) ---------- */

function loadFromOtherTab() {
  const b = readStore(BOOKINGS_KEY, defaultBookings);
  state.bookings = b.bookings;
  state.nextBookingId = b.nextBookingId;
  const m = readStore(MEDIDESK_KEY, defaultMedi);
  state.medi = { blocked: m.blocked, records: m.records, queue: m.queue, outage: m.outage };
}

function refreshIfChanged() {
  const before = state.lastSnapshot;
  loadFromOtherTab();
  state.lastSnapshot = snapshot();
  if (state.userId && before !== state.lastSnapshot) render();
}

/* ---------- events ---------- */

document.body.addEventListener("click", (event) => {
  resetIdle();
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const { action, id, view, email, channel } = target.dataset;
  if (action === "pick") { state.login.email = email; state.login.password = PASSWORD; state.notice = null; render(); }
  if (action === "signin") submitSignIn();
  if (action === "signout") signOut();
  if (action === "idle-demo") idleLogout();
  if (action === "nav") go(view);
  if (action === "day") { state.dayIndex = Number(id); render(); }
  if (action === "book") book(id);
  if (action === "move") changeTo(id);
  if (action === "change") startChange();
  if (action === "stop-change") stopChange();
  if (action === "cancel") cancel(id);
  if (action === "reminder") reminderNow(id);
  if (action === "channel") setChannel(channel);
  if (action === "noshow") markNoShow(id);
  if (action === "outage") toggleOutage();
});

document.body.addEventListener("input", (event) => {
  resetIdle();
  const field = event.target;
  if (field.id === "email") state.login.email = field.value;
  if (field.id === "password") state.login.password = field.value;
});

window.addEventListener("storage", (event) => {
  if (event.key === BOOKINGS_KEY || event.key === MEDIDESK_KEY) refreshIfChanged();
});
setInterval(refreshIfChanged, POLL_MS);

/* ---------- views ---------- */

function chips(ids) { return ids.map((id) => `<span class="chip">${id}</span>`).join(""); }

function header() {
  return `
    <header class="top">
      <div class="top-row">
        <div class="brand">
          <div class="mark" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
          <div>
            <h1>ClinicBook</h1>
            <p>University Health Center</p>
          </div>
        </div>
        <div class="window-flag">
          <strong>Booking rules</strong>
          <span>One appointment per calendar week · cancel or change ${hours(BR2_MS)} ahead</span>
        </div>
      </div>
    </header>`;
}

function banner() {
  if (!state.notice) return "";
  return `<section class="notice"><h2>${esc(state.notice.title)}</h2><p>${esc(state.notice.body)}</p></section>`;
}

function identityBar() {
  const user = currentUser();
  if (!user) return "";
  const labels = { slots: "Day slots", mine: "My bookings", notices: "Notifications", schedule: "Schedule", medidesk: "MediDesk link" };
  return `
    <div class="identity-bar">
      <div class="who">
        <div class="avatar">${esc(user.initials)}</div>
        <div><strong>${esc(user.name)}</strong><span>${esc(ROLE_LABEL[user.role])} · signed in</span></div>
      </div>
      <nav class="nav" aria-label="ClinicBook">
        ${allowedViews(user).map((view) => `<button class="tab" type="button" data-action="nav" data-view="${view}" ${state.view === view ? 'aria-current="page"' : ""}>${labels[view]}</button>`).join("")}
        <button class="btn-quiet" type="button" data-action="idle-demo" title="Demo of R15: log-out after ${BR4_MS / 60000} minutes without activity">Simulate idle time</button>
        <button class="btn-quiet" type="button" data-action="signout">Sign out</button>
      </nav>
    </div>`;
}

function reqbar() {
  return `<div class="reqbar"><em>On this screen</em>${chips(VIEW_REQS[state.view] || [])}</div>`;
}

function footer() {
  return `<p class="footer-note">Educational prototype for Milestone 2. Active requirements are R01–R09 and R13–R21. F4 (R10–R12) is removed. The university account service, MediDesk, and email/in-app delivery are simulated; reminders run only while this page is open. Role checks and privacy limits are enforced in this front-end code only; a real system needs server-side authorization and a shared database.</p>`;
}

function shell(body, withIdentity) {
  return `${header()}<main class="shell">${withIdentity ? identityBar() : ""}${reqbar()}${banner()}${body}${footer()}</main>`;
}

function daySwitch() {
  return `<div class="days">${state.days.map((day, index) => `
    <button class="tab" type="button" data-action="day" data-id="${index}" ${state.dayIndex === index ? 'aria-current="page"' : ""}>${esc(formatDay(day))}</button>`).join("")}</div>`;
}

function signInView() {
  const people = USERS.map((item) => `
    <button class="choice" type="button" data-action="pick" data-email="${esc(item.email)}">
      <span><b>${esc(item.name)}</b><span>${esc(ROLE_LABEL[item.role])} · ${esc(item.email)}</span></span>
    </button>`).join("");
  const contact = state.rejected ? `
    <section class="panel refusal" style="margin-top: 12px;">
      <h2>Contact the IT department</h2>
      <p><strong>University IT</strong><br>Identity and integration services<br>it-support@university.edu</p>
      <p class="muted">Password resets and account locks are handled by the university account service, not by ClinicBook.</p>
    </section>` : "";
  return shell(`
    <section class="panel narrow">
      <h2>Sign in with your university account</h2>
      <p class="muted">ClinicBook does not keep passwords. The sign-in is handed to the university account service (simulated), which confirms who you are and your role (R13). Choose a demonstration user to fill the form.</p>
      <div class="stack" style="margin: 12px 0;">${people}</div>
      <label class="field">University email<input id="email" value="${esc(state.login.email)}" autocomplete="off"></label>
      <label class="field">Password<input id="password" type="password" value="${esc(state.login.password)}" autocomplete="off"></label>
      <p class="muted">Demonstration password: <strong>${PASSWORD}</strong>.</p>
      <div class="inline-actions">
        <button class="btn" type="button" data-action="signin">Continue to university sign-in</button>
      </div>
    </section>${contact}`, false);
}

function slotsView() {
  const user = currentUser();
  const day = state.days[state.dayIndex];
  const mine = activeBookingsOf(user.id);
  const cards = state.slots
    .filter((item) => item.day === day)
    .sort((a, b) => a.time.localeCompare(b.time))
    .map((item) => {
      const st = slotState(item);
      const own = mine.some((b) => b.slotId === item.id);
      let label = st === "free" ? "Free" : st === "unavailable" ? "Unavailable (MediDesk)" : own ? "Your appointment" : "Booked";
      let action = `<span class="status">${esc(label)}</span>`;
      if (st === "free") {
        action = state.changing
          ? `<button class="btn" type="button" data-action="move" data-id="${item.id}">Move here</button>`
          : `<button class="btn" type="button" data-action="book" data-id="${item.id}">Book</button>`;
      }
      return `
        <article class="card ${esc(item.clinicianId)} ${st !== "free" ? "booked" : ""}">
          <div class="time">${esc(item.time)}</div>
          <div>
            <h3>${esc(TYPE_LABEL[item.clinicianId])}</h3>
            <p>${esc(label)} · no other patient's name is shown</p>
          </div>
          <div class="inline-actions">${action}</div>
        </article>`;
    }).join("");
  return shell(`
    <section class="panel">
      <div class="panel-head">
        <div>
          <h2>Day slots</h2>
          <p class="muted">Booked and free slots for ${esc(formatDay(day))} (R05). Other patients are never shown. ${state.changing ? "You are changing your appointment (R08)." : "Select Book to reserve a slot (R07). A slot freed after a no-show is booked the same way (R19)."}</p>
          ${state.changing ? `<div class="inline-actions" style="margin-top:8px;"><button class="btn-quiet" type="button" data-action="stop-change">Keep my current appointment</button></div>` : ""}
        </div>
        ${daySwitch()}
      </div>
      <div class="slot-list" style="margin-top: 14px;">${cards}</div>
    </section>`, true);
}

function mineView() {
  const user = currentUser();
  const own = state.bookings.filter((item) => item.patientId === user.id);
  const active = own.find((item) => item.status === "booked");
  const channels = CHANNELS.map((channel) => `
    <button class="tab" type="button" data-action="channel" data-channel="${esc(channel)}" ${user.channel === channel ? 'aria-current="page"' : ""}>${esc(channel)}</button>`).join("");
  const rows = own.length ? own.map((item) => {
    const slot = slotById(item.slotId);
    return `<tr><td>${esc(formatDay(slot.day))}</td><td>${esc(slot.time)}</td><td>${esc(TYPE_LABEL[slot.clinicianId])}</td><td>${esc(STATUS_LABEL[item.status])}</td></tr>`;
  }).join("") : `<tr><td colspan="4">No appointments yet.</td></tr>`;
  return shell(`
    <section class="panel">
      <h2>My bookings and profile</h2>
      <p class="muted">Your role can view your own data (R14). Statuses, including a no-show, stay on this list after the slot is freed (R09, R17).</p>
      <dl class="facts">
        <div><dt>Name</dt><dd>${esc(user.name)}</dd></div>
        <div><dt>Role</dt><dd>${esc(ROLE_LABEL[user.role])}</dd></div>
        <div><dt>Email</dt><dd>${esc(user.email)}</dd></div>
        <div><dt>University ID</dt><dd>${esc(user.universityId)}</dd></div>
        <div><dt>Notification channel</dt><dd>${esc(user.channel)}</dd></div>
      </dl>
      <h3>My appointments</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Time</th><th>Type</th><th>Status</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="inline-actions" style="margin-top: 16px;">
        ${active ? `<button class="btn" type="button" data-action="change">Change appointment</button>
        <button class="btn-danger" type="button" data-action="cancel" data-id="${active.id}">Cancel appointment</button>
        <button class="btn-quiet" type="button" data-action="reminder" data-id="${active.id}">Send reminder now (demo)</button>` : ""}
      </div>
      <h3>Preferred notification channel</h3>
      <p class="muted">Confirmations and reminders use this channel (R03). A reminder is scheduled ${hours(BR3_MS)} before each appointment (R01). SMS is not offered in release 1.0 (fixed budget).</p>
      <div class="filters">${channels}</div>
    </section>`, true);
}

function noticesView() {
  const user = currentUser();
  const mine = state.notices.filter((item) => item.userId === user.id);
  const cards = mine.map((item) => `
    <article class="card physician">
      <div class="time">${esc(item.channel)}</div>
      <div>
        <h3>${esc(item.title)}</h3>
        <p>${esc(item.body)}</p>
        ${item.kind === "booking" ? `<p><span class="timer ${item.sentSeconds <= 3 ? "ok" : "bad"}">${formatSpan(item.sentSeconds)} · limit 3 seconds · R02</span></p>` : ""}
      </div>
    </article>`).join("");
  return shell(`
    <section class="panel">
      <h2>Your notifications</h2>
      <p class="muted">Only messages for you appear here. A confirmation is sent on your preferred channel and timed against 3 seconds (R02, R03).</p>
      <div class="slot-list" style="margin-top: 14px;">${cards || `<div class="empty">No notification yet. Book a slot, or open My bookings and ask for the reminder.</div>`}</div>
    </section>`, true);
}

// R05: what each staff role sees of each slot. A no-show record is separate from the slot state (R17).
function scheduleRows(user) {
  return state.slots
    .filter((slot) => can(user, "view-all") || (can(user, "view-own") && slot.clinicianId === user.id))
    .sort((a, b) => a.day.localeCompare(b.day) || a.time.localeCompare(b.time))
    .map((slot) => {
      const st = slotState(slot);
      const booking = activeBookingForSlot(slot.id);
      const patient = booking ? userById(booking.patientId) : null;
      return { slot, st, booking, patient };
    });
}

function scheduleView() {
  const user = currentUser();
  const isReception = user.role === "reception";
  const rows = scheduleRows(user).map(({ slot, st, booking, patient }) => {
    const stateText = st === "unavailable" ? "Unavailable (MediDesk)" : st === "booked" ? "Booked" : "Free";
    const records = noShowRecordsForSlot(slot.id).map((item) => {
      const who = userById(item.patientId);
      return `No-show record: ${esc(who.name)}, ${esc(who.universityId)}`;
    }).join("<br>");
    return `<tr>
      <td>${esc(formatDay(slot.day))} ${esc(slot.time)}</td>
      ${isReception ? `<td>${esc(userById(slot.clinicianId).name)}</td>` : `<td>${esc(TYPE_LABEL[slot.clinicianId])}</td>`}
      <td>${stateText}${records ? `<div class="muted">${records}</div>` : ""}</td>
      <td>${patient ? esc(patient.name) : "—"}</td>
      <td>${patient ? esc(patient.universityId) : "—"}</td>
      <td>${booking ? `<button class="btn-quiet" type="button" data-action="noshow" data-id="${booking.id}">Mark no-show</button>` : ""}</td>
    </tr>`;
  }).join("");
  return shell(`
    <section class="panel">
      <h2>${isReception ? "Reception schedule" : "My schedule"}</h2>
      <p class="muted">${isReception
        ? "All slots of all clinicians. For a booked slot only the patient's name and university ID are shown; the appointment type is not (R05)."
        : "Only your own slots. For a booked slot the patient's name, university ID and appointment type are shown (R05)."}
        Updates from other tabs appear within ${POLL_MS / 1000} seconds (R04). Mark no-show records the miss (R09) and frees the slot (R16). No reason for the visit is stored (R18).</p>
      <div class="table-wrap" style="margin-top: 14px;">
        <table>
          <thead><tr><th>Slot</th><th>${isReception ? "Clinician" : "Type"}</th><th>Status</th><th>Patient name</th><th>University ID</th><th></th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>`, true);
}

function mediView() {
  const records = state.medi.records.map((item) =>
    `<tr><td>${esc(item.at)}</td><td>${esc(item.action)}</td><td>${esc(item.slot)}</td><td>${esc(item.patientRef)}</td><td>${esc(item.note)}</td></tr>`
  ).join("") || `<tr><td colspan="5">No records yet. Book, cancel, or mark a no-show as a patient and reception in another tab.</td></tr>`;
  return shell(`
    <section class="panel">
      <h2>MediDesk link (simulated)</h2>
      <p class="muted">Every booking, change and cancellation is sent to MediDesk (R06). A no-show sends a release the same way, and a blocked slot stays unavailable (R20). The release has no clinical note (R18). Status: <strong>${state.medi.outage ? "MediDesk unreachable" : "connected"}</strong>. Queued cancellations and releases: ${state.medi.queue.length}.</p>
      <div class="inline-actions" style="margin: 12px 0;">
        <button class="btn${state.medi.outage ? "" : "-danger"}" type="button" data-action="outage">${state.medi.outage ? "Reconnect MediDesk" : "Simulate MediDesk outage"}</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Time</th><th>Action</th><th>Slot</th><th>Patient ref.</th><th>Note</th></tr></thead>
          <tbody>${records}</tbody>
        </table>
      </div>
    </section>`, true);
}

function render() {
  const user = currentUser();
  let body = signInView();
  if (user && !allowedViews(user).includes(state.view)) state.view = allowedViews(user)[0];
  if (user && state.view === "slots") body = slotsView();
  else if (user && state.view === "mine") body = mineView();
  else if (user && state.view === "notices") body = noticesView();
  else if (user && state.view === "schedule") body = scheduleView();
  else if (user && state.view === "medidesk") body = mediView();
  app.innerHTML = body;
  const active = document.activeElement && document.activeElement.id;
  if (active && document.getElementById(active)) document.getElementById(active).focus();
}

buildSlots();
loadData();
persist();
state.bookings.filter((b) => b.status === "booked").forEach(scheduleReminder);
render();
