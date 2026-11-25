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
    label, input { display: block; }
    input { width: 100%; margin: .25rem 0 1rem; padding: .6rem; border: 1px solid #677870;
            border-radius: .35rem; font: inherit; }
    button, .button { display: inline-block; border: 0; border-radius: .4rem; padding: .6rem .9rem;
                      background: #225c42; color: white; font: inherit; cursor: pointer; }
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
  return `${start.toLocaleDateString("en-AU")} · ${time.format(start)} to ${time.format(end)}`;
}

function loginPage(message = "") {
  return layout("Login", `
    <h1>Community Volunteer Board</h1>
    <p>Sign in to find and register for volunteer shifts.</p>
    ${message ? `<p role="alert">${escapeHtml(message)}</p>` : ""}
    <form action="/login" method="post">
      <label for="email">Email address</label>
      <input id="email" name="email" type="email" autocomplete="username" required>
      <label for="password">Password</label>
      <input id="password" name="password" type="password"
             autocomplete="current-password" required>
      <button type="submit">Sign in</button>
    </form>`);
}

function eventBoard(events) {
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
    ${cards || "<p>No upcoming events.</p>"}
    <form action="/logout" method="post"><button type="submit">Sign out</button></form>`);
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

module.exports = { layout, loginPage, eventBoard, shiftPage };
