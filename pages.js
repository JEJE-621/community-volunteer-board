const escapeHtml = (text) => String(text)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

function layout(title, content, isLoginPage = false) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} | Community Volunteer Board</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: flow-root; isolation: isolate;
           background: #f1f4e6; color: #20332b; font: 1rem/1.5 system-ui, sans-serif; }
    body::before { content: ""; position: fixed; inset: 0; z-index: -1; pointer-events: none;
                   background: url("/assets/page-background.png") center bottom / cover no-repeat; }
    body.login-page::before { background-image: url("/assets/login-background.png"); }
    @media (max-width: 40rem) and (orientation: portrait) {
      body::before { background-size: 100% auto; }
    }
    main { width: min(38rem, 100% - 2rem); margin: 3rem auto; background: white;
           border: 1px solid #d7e3dc; border-radius: 1rem; padding: clamp(1rem, 5vw, 2rem); }
    h1, h2 { line-height: 1.2; }
    h1 { margin-top: 0.6rem; }
    article { padding: 1rem; margin: 1rem 0; border: 1px solid #d7e3dc; border-radius: .65rem; }
    article h2 { margin-top: 0; }
    label, input, textarea, select { display: block; }
    input, textarea, select { width: 100%; margin: .25rem 0 1rem; padding: .6rem; border: 1px solid #677870;
            border-radius: .35rem; font: inherit; }
    textarea { min-height: 7rem; resize: vertical; }
    .time-fields { display: grid; gap: 0 1rem; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .time-fields input { min-width: 0; }
    .board-actions { display: flex; flex-wrap: wrap; gap: .6rem; }
    .page-nav { display: flex; flex-wrap: wrap; gap: .8rem; align-items: center; justify-content: space-between; }
    .time-note { margin: 0 0 .7rem; color: #4d6257; font-size: .9rem; }
    [role="status"] { padding: .7rem 1rem; background: #e9f6ee; border-radius: .35rem; }
    @media (max-width: 34rem) { .time-fields { grid-template-columns: 1fr; } }
    button, .button { display: inline-block; border: 0; border-radius: .4rem; padding: .6rem .9rem;
                      background: #225c42; color: white; font: inherit; cursor: pointer; }
    [role="status"]:empty { padding: 0; margin: 0; }
    button:disabled { cursor: wait; opacity: .65; }
    .danger-button { background: #9b3022; }
    .secondary-button { background: #e9f2ec; color: #225c42; }
    .shift-actions { display: flex; flex-wrap: wrap; gap: .6rem; margin-top: 1rem; }
    dialog { width: min(28rem, 100% - 2rem); border: 1px solid #d7e3dc; border-radius: 1rem;
             padding: clamp(1rem, 5vw, 1.5rem); color: inherit; overflow-wrap: anywhere; }
    dialog::backdrop { background: rgb(25 49 37 / 56%); }
    dialog h2 { margin-top: 0; }
    .sign-out { background: transparent; color: #225c42; padding: .25rem 0; text-decoration: underline; }
    a { color: #225c42; }
    .button { text-decoration: none; }
    dt { font-weight: 650; }
    dd { margin: 0 0 .6rem; }
    [role="alert"] { color: #9b3022; }
  </style>
</head>
<body${isLoginPage ? ' class="login-page"' : ""}>
  <main>${content}</main>
</body>
</html>`;
}

function shiftSchedule(event) {
  const start = new Date(event.starts_at);
  const end = new Date(event.ends_at);
  const time = new Intl.DateTimeFormat("en-AU", { hour: "numeric", minute: "2-digit" });
  const startDate = start.toLocaleDateString("en-AU");
  const endDate = end.toLocaleDateString("en-AU");
  const endLabel = endDate === startDate ? time.format(end) : `${endDate}, ${time.format(end)}`;
  return `${startDate} · ${time.format(start)} to ${endLabel}`;
}

function loginPage(message = "", registered = false) {
  return layout("Login", `
    <h1>Community Volunteer Board</h1>
    <p>Sign in to find or post volunteer shifts.</p>
    ${registered ? '<p role="status">Account created. You can now sign in.</p>' : ""}
    ${message ? `<p role="alert">${escapeHtml(message)}</p>` : ""}
    <form action="/login" method="post">
      <label for="email">Email address</label>
      <input id="email" name="email" type="email" autocomplete="username" required>
      <label for="password">Password</label>
      <input id="password" name="password" type="password"
             autocomplete="current-password" required>
      <button type="submit">Sign in</button>
    </form>
    <p>New here? <a href="/register">Create an account</a></p>`, true);
}

function registerPage(message = "", fields = {}) {
  return layout("Create an Account", `
    <h1>Create an account</h1>
    ${message ? `<p role="alert">${escapeHtml(message)}</p>` : ""}

    <form action="/register" method="post">
      <label for="name">Full name</label>
      <input id="name" name="name" autocomplete="name" maxlength="100"
             value="${escapeHtml(fields.name ?? "")}" required>

      <label for="email">Email address</label>
      <input id="email" name="email" type="email" autocomplete="email" maxlength="254"
             value="${escapeHtml(fields.email ?? "")}" required>

      <label for="password">Password (at least 8 characters)</label>
      <input id="password" name="password" type="password" autocomplete="new-password"
             minlength="8" maxlength="128" required>

      <label for="role">Account type</label>
      <select id="role" name="role" required>
        <option value="">Choose an account type</option>
        <option value="student"${fields.role === "student" ? " selected" : ""}>Student</option>
        <option value="charity"${fields.role === "charity" ? " selected" : ""}>Charity worker</option>
      </select>

      <button type="submit">Create Account</button>
    </form>
    <p><a href="/">Back to sign in</a></p>`);
}

function eventBoard(events, canPost, posted, userName) {
  const cards = events.map((event) => `
    <article>
      <h2>${escapeHtml(event.title)}</h2>
      <p>${escapeHtml(event.description)}</p>
      <p>${shiftSchedule(event)} · ${escapeHtml(event.location)}</p>
      <a class="button" href="/shifts/${event.event_id}">View Shift Details</a>
    </article>`).join("");

  return layout("Event Board", `
    <h1>Event Board</h1>
    <p>Welcome, <strong>${escapeHtml(userName)}</strong>!</p>
    <p>Browse upcoming volunteer opportunities.</p>
    ${posted ? '<p role="status">Your volunteer shift was published.</p>' : ""}
    <nav class="board-actions" aria-label="Shift management">
      ${canPost
        ? `<a class="button" href="/charity/post">Post a Volunteer Shift</a>
           <a class="button" href="/charity/shifts">My Posted Shifts</a>`
        : '<a class="button" href="/registrations">My Registrations</a>'}
    </nav>
    ${cards || "<p>No upcoming events.</p>"}
    <form action="/logout" method="post"><button type="submit">Sign out</button></form>`);
}

function charityShiftForm(postToken, fields = {}, message = "", eventId = null) {
  const heading = eventId ? "Edit Volunteer Shift" : "Post a Volunteer Shift";
  const action = eventId ? `/charity/shifts/${eventId}/edit` : "/charity/post";
  const value = (name) => escapeHtml(fields[name] ?? "");
  const timezone = escapeHtml(Intl.DateTimeFormat().resolvedOptions().timeZone);
  return layout(heading, `
    <nav class="page-nav" aria-label="Account">
      <a href="/events.html">Back to Event Board</a>
      <a href="/charity/shifts">My Posted Shifts</a>
      <form action="/logout" method="post"><button class="sign-out" type="submit">Sign out</button></form>
    </nav>
    <h1>${heading}</h1>
    ${message ? `<p role="alert">${escapeHtml(message)}</p>` : ""}
    <form action="${action}" method="post">
      <input name="post_token" type="hidden" value="${escapeHtml(postToken)}">
      <label for="title">Event title</label>
      <input id="title" name="title" maxlength="100" value="${value("title")}" required>

      <label for="description">Description</label>
      <textarea id="description" name="description" maxlength="2000" required>${value("description")}</textarea>

      <label for="location">Location</label>
      <input id="location" name="location" maxlength="150" value="${value("location")}" required>

      <p class="time-note" id="event-timezone">Time zone: ${timezone}</p>
      <div class="time-fields">
        <div>
          <label for="starts_at">Start date and time</label>
          <input id="starts_at" name="starts_at" type="datetime-local" aria-describedby="event-timezone"
                 value="${value("starts_at")}" required>
        </div>
        <div>
          <label for="ends_at">End date and time</label>
          <input id="ends_at" name="ends_at" type="datetime-local" aria-describedby="event-timezone"
                 value="${value("ends_at")}" required>
        </div>
      </div>

      <label for="capacity">Volunteer places</label>
      <input id="capacity" name="capacity" type="number" min="1" step="1" value="${value("capacity")}" required>

      <button type="submit">${eventId ? "Save Changes" : "Publish Shift"}</button>
    </form>`);
}

function myRegistrationsPage(bookings, now, postToken) {
  const cards = bookings.map((booking) => `
    <article>
      <h2><a href="/shifts/${booking.event_id}">${escapeHtml(booking.title)}</a></h2>
      <p>${shiftSchedule(booking)} · ${escapeHtml(booking.location)}</p>
      ${booking.starts_at > now
        ? `<button class="danger-button" type="button" data-event-id="${booking.event_id}">
            Cancel registration
          </button>`
        : "<p>This shift has already started.</p>"}
    </article>`).join("");

  return layout("My Registrations", `
    <a href="/events.html">Back to Event Board</a>
    <h1>My Registrations</h1>
    <p id="cancellation-status" role="status" tabindex="-1"></p>
    <div id="bookings" data-post-token="${escapeHtml(postToken)}">${cards}</div>
    <p id="no-bookings"${bookings.length ? " hidden" : ""}>You have no shift registrations.</p>
    <dialog id="cancel-booking" aria-labelledby="cancel-heading" aria-describedby="cancel-description">
      <h2 id="cancel-heading">Cancel your registration?</h2>
      <p id="cancel-description">Cancelling your booking for <strong id="cancel-shift-name"></strong>
        will free the place for another student.</p>
      <form method="dialog" class="shift-actions">
        <button class="secondary-button" type="submit" value="keep" autofocus>Keep my booking</button>
        <button class="danger-button" type="submit" value="confirm">Confirm cancellation</button>
      </form>
    </dialog>
    <script>
      const bookings = document.getElementById("bookings");
      const notice = document.getElementById("cancellation-status");
      const empty = document.getElementById("no-bookings");

      const dialog = document.getElementById("cancel-booking");
      const shiftName = document.getElementById("cancel-shift-name");
      let selectedButton;

      for (const button of bookings.querySelectorAll("button[data-event-id]")) {
        button.addEventListener("click", () => {
          selectedButton = button;
          shiftName.textContent = button.closest("article").querySelector("h2").textContent.trim();
          dialog.returnValue = "";
          dialog.showModal();
        });
      }

      dialog.addEventListener("close", async () => {
        const button = selectedButton;
        selectedButton = null;
        if (!button || dialog.returnValue !== "confirm") return;

        const card = button.closest("article");
        button.disabled = true;
        notice.textContent = "";

        try {
          const response = await fetch("/registrations/cancel", {
            method: "POST",
            body: new URLSearchParams({
              event_id: button.dataset.eventId,
              post_token: bookings.dataset.postToken
            })
          });
          const result = await response.json();
          notice.textContent = result.message;

          if (response.ok) {
            card.remove();
            empty.hidden = bookings.firstElementChild !== null;
            notice.focus();
          }
        } catch {
          notice.textContent = "Could not cancel the registration. Try again.";
        } finally {
          button.disabled = false;
        }
      });
    </script>`);
}

function myPostedShiftsPage(shifts, postToken, notice) {
  const cards = shifts.map((shift) => {
    const roster = shift.studentNames.map((name) => `<li>${escapeHtml(name)}</li>`).join("");

    return `<article>
      <h2><a href="/shifts/${shift.event_id}">${escapeHtml(shift.title)}</a></h2>
      <p>${shiftSchedule(shift)} · ${escapeHtml(shift.location)}</p>
      <p>${shift.studentNames.length} of ${shift.capacity} places filled</p>
      ${roster ? `<h3>Registered students</h3><ul>${roster}</ul>` : "<p>No students have registered yet.</p>"}
      <div class="shift-actions">
        <a class="button secondary-button" href="/charity/shifts/${shift.event_id}/edit">Edit shift</a>
        <form action="/charity/shifts/${shift.event_id}/delete" method="post"
              onsubmit="return window.confirm('Delete this shift? It will be removed from the Event Board and student bookings.')">
          <input name="post_token" type="hidden" value="${escapeHtml(postToken)}">
          <button class="danger-button" type="submit">Delete shift</button>
        </form>
      </div>
    </article>`;
  }).join("");

  return layout("My Posted Shifts", `
    <nav class="page-nav" aria-label="Shift management">
      <a href="/events.html">Back to Event Board</a>
      <a href="/charity/post">Post a Volunteer Shift</a>
    </nav>
    <h1>My Posted Shifts</h1>
    ${notice === "updated" ? '<p role="status">Volunteer shift updated.</p>' : ""}
    ${notice === "deleted" ? '<p role="status">Volunteer shift deleted.</p>' : ""}
    ${cards || "<p>You haven’t posted any shifts yet.</p>"}`);
}

function shiftPage(event, canRegister) {
  const placesLeft = event.capacity - event.registration_count;
  let registration = "<p>This shift is full.</p>";

  if (event.is_registered) {
    registration = `<p><strong>You’re registered for this shift.</strong></p>
      <p><a href="/registrations">My Registrations</a></p>`;
  } else if (event.starts_at <= new Date().toISOString()) {
    registration = "<p>Registration is closed.</p>";
  } else if (!canRegister) {
    registration = "<p>Students can register for this shift.</p>";
  } else if (placesLeft > 0) {
    registration = `<form action="/shifts/${event.event_id}/register" method="post">
      <button type="submit">Register for this shift</button>
    </form>`;
  }

  return layout("Shift Details", `
    <a href="/events.html">Back to Event Board</a>
    <h1>${escapeHtml(event.title)}</h1>
    <p>${escapeHtml(event.description)}</p>
    <dl>
      <dt>Date and time</dt><dd>${shiftSchedule(event)}</dd>
      <dt>Location</dt><dd>${escapeHtml(event.location)}</dd>
      <dt>Places available</dt><dd>${Math.max(0, placesLeft)} of ${event.capacity}</dd>
    </dl>
    ${registration}`);
}

module.exports = {
  layout, loginPage, registerPage, eventBoard, shiftPage, charityShiftForm,
  myRegistrationsPage, myPostedShiftsPage
};
