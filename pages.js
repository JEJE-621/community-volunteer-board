const escapeHtml = (text) => String(text)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

function layout(title, content) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} | Community Volunteer Board</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #f2f6f3; color: #20332b; font: 1rem/1.5 system-ui, sans-serif; }
    main { width: min(38rem, 100% - 2rem); margin: 3rem auto; background: white;
           border: 1px solid #d7e3dc; border-radius: 1rem; padding: clamp(1rem, 5vw, 2rem); }
    h1, h2 { line-height: 1.2; }
    h1 { margin-top: 0.6rem; }
    article { padding: 1rem; margin: 1rem 0; border: 1px solid #d7e3dc; border-radius: .65rem; }
    article h2 { margin-top: 0; }
    label, input, textarea { display: block; }
    input, textarea { width: 100%; margin: .25rem 0 1rem; padding: .6rem; border: 1px solid #677870;
            border-radius: .35rem; font: inherit; }
    textarea { min-height: 7rem; resize: vertical; }
    .time-fields { display: grid; gap: 0 1rem; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .time-fields input { min-width: 0; }
    .page-nav { display: flex; flex-wrap: wrap; gap: .8rem; align-items: center; justify-content: space-between; }
    .time-note { margin: 0 0 .7rem; color: #4d6257; font-size: .9rem; }
    [role="status"] { padding: .7rem 1rem; background: #e9f6ee; border-radius: .35rem; }
    @media (max-width: 34rem) { .time-fields { grid-template-columns: 1fr; } }
    button, .button { display: inline-block; border: 0; border-radius: .4rem; padding: .6rem .9rem;
                      background: #225c42; color: white; font: inherit; cursor: pointer; }
    .sign-out { background: transparent; color: #225c42; padding: .25rem 0; text-decoration: underline; }
    a { color: #225c42; }
    .button { text-decoration: none; }
    dt { font-weight: 650; }
    dd { margin: 0 0 .6rem; }
    [role="alert"] { color: #9b3022; }
  </style>
</head>
<body>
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

function loginPage(message = "") {
  return layout("Login", `
    <h1>Community Volunteer Board</h1>
    <p>Sign in to find or post volunteer shifts.</p>
    ${message ? `<p role="alert">${escapeHtml(message)}</p>` : ""}
    <form action="/login" method="post">
      <label for="email">Email address</label>
      <input id="email" name="email" type="email" autocomplete="username" required>
      <label for="password">Password</label>
      <input id="password" name="password" type="password"
             autocomplete="current-password" required>
      <button type="submit">Sign in</button>
      </form>
      <p>New here? <a href="/register">Create an account</a></p>`);
}

function eventBoard(events, canPost, posted) {
  const cards = events.map((event) => `
    <article>
      <h2>${escapeHtml(event.title)}</h2>
      <p>${escapeHtml(event.description)}</p>
      <p>${shiftSchedule(event)} · ${escapeHtml(event.location)}</p>
      <a class="button" href="/shifts/${event.event_id}">View Shift Details</a>
    </article>`).join("");

  return layout("Event Board", `
    <h1>Event Board</h1>
    <p>Browse upcoming volunteer opportunities.</p>
    ${posted ? '<p role="status">Your volunteer shift was published.</p>' : ""}
    ${canPost ? '<a class="button" href="/charity/post">Post a Volunteer Shift</a>' : ""}
    ${cards || "<p>No upcoming events.</p>"}
    <form action="/logout" method="post"><button type="submit">Sign out</button></form>`);
}

function charityPostPage(postToken, fields = {}, message = "") {
  const value = (name) => escapeHtml(fields[name] ?? "");
  const timezone = escapeHtml(Intl.DateTimeFormat().resolvedOptions().timeZone);
  return layout("Post a Volunteer Shift", `
    <nav class="page-nav" aria-label="Account">
      <a href="/events.html">Back to Event Board</a>
      <form action="/logout" method="post"><button class="sign-out" type="submit">Sign out</button></form>
    </nav>
    <h1>Post a Volunteer Shift</h1>
    ${message ? `<p role="alert">${escapeHtml(message)}</p>` : ""}
    <form action="/charity/post" method="post">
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

      <button type="submit">Publish Shift</button>
    </form>`);
}

function shiftPage(event, canRegister) {
  const placesLeft = event.capacity - event.registration_count;
  let registration = "<p>This shift is full.</p>";

  if (event.is_registered) {
    registration = "<p><strong>You’re registered for this shift.</strong></p>";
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

function registerPage(error = "") {
  return layout("Create an Account", `
    <h1>Create an account</h1>
    ${error ? `<p role="alert">${escapeHtml(error)}</p>` : ""}

    <form action="/register" method="post">
      <label for="name">Full name</label>
      <input id="name" name="name" autocomplete="name" maxlength="100" required>

      <label for="email">Email address</label>
      <input id="email" name="email" type="email" autocomplete="email"
            maxlength="254" required>

      <label for="password">Password (at least 8 characters)</label>
      <input id="password" name="password" type="password"
            autocomplete="new-password" minlength="8" maxlength="128" required>

      <label for="role">Account type</label>
      <select id="role" name="role" required>
        <option value="">Choose an account type</option>
        <option value="student">Student</option>
        <option value="charity">Charity worker</option>
      </select>

      <p><button type="submit">Create Account</button></p>
    </form>

    <p><a href="/">Back to sign in</a></p>`);
}

module.exports = {
  layout, loginPage, eventBoard, shiftPage, charityPostPage, registerPage
};
