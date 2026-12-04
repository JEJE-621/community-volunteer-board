const eventCategories = ["Environment", "Food Relief", "Community Support", "Education", "Other"];
const shiftActions = {
  register: "Register for this shift",
  waitlist: "Join waitlist",
  "leave-waitlist": "Leave waitlist"
};

const escapeHtml = (text) => String(text)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

function layout(title, content, pageClass = "", navigation = "", showThemeSwitch = false) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} | Community Volunteer Board</title>
  <script>
    try {
      if (localStorage.getItem("volunteer-board-theme") === "dark") {
        document.documentElement.dataset.theme = "dark";
      }
    } catch {
      // The theme still works for this page when storage is unavailable.
    }
  </script>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: flow-root; isolation: isolate;
           background: #f1f4e6; color: #20332b; font: 1rem/1.5 system-ui, sans-serif; }
    body::before { content: ""; position: fixed; inset: 0; z-index: 0; pointer-events: none;
                   background: url("/assets/page-background.png") center bottom / cover no-repeat; }
    body.login-page::before { background-image: url("/assets/login-background.png"); }
    @media (max-width: 40rem) and (orientation: portrait) {
      body::before { background-size: 100% auto; }
    }
    main { position: relative; z-index: 1; width: min(38rem, 100% - 2rem); margin: 3rem auto;
           background: white; border: 1px solid #d7e3dc; border-radius: 1rem;
           padding: clamp(1rem, 5vw, 2rem); }
    :is(.login-page main, main.app-panel) {
      border-color: #849a86;
      box-shadow: 0 12px 32px rgb(32 51 43 / 12%);
      color: #0a2518;
    }
    .login-page main { background-color: rgb(255 255 255 / 52%); }
    main.app-panel {
      width: min(68rem, 100% - 2rem);
      background-color: rgb(255 255 255 / 36%);
    }
    .app-panel article { border-color: #6c8470; }
    .app-panel :where(a:not(.button)) { color: #0a2518; }
    .login-page input { color: #20332b; background-color: white; }
    .login-page a { color: #092d1c; }
    .login-page [role="alert"] { color: #3d130d; }
    h1, h2 { line-height: 1.2; }
    h1 { margin-top: 0.6rem; }
    article { padding: 1rem; margin: 1rem 0; border: 1px solid #d7e3dc; border-radius: .65rem; }
    article h2 { margin-top: 0; }
    .app-panel .alert-unread { background-color: #e1f2e7; border-inline-start: .35rem solid #2c7850; }
    label, input, textarea, select { display: block; }
    input, textarea, select { width: 100%; margin: .25rem 0 1rem; padding: .6rem; border: 1px solid #677870;
            border-radius: .35rem; font: inherit; }
    textarea { min-height: 7rem; resize: vertical; }
    .time-fields { display: grid; gap: 0 1rem; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .time-fields input { min-width: 0; }
    .board-heading, .toolbar { display: flex; flex-wrap: wrap; align-items: center;
                               justify-content: space-between; gap: .65rem 1rem; }
    .board-heading h1 { margin-bottom: .6rem; }
    .event-search { display: flex; flex-wrap: wrap; align-items: end; gap: .6rem 1rem; }
    .event-search a { color: inherit; }
    .event-query { flex: 1 1 15rem; }
    .event-query input { margin-bottom: 0; }
    .available-filter { display: flex; align-items: center; gap: .4rem; min-height: 2.7rem; }
    .available-filter input { width: 1rem; height: 1rem; margin: 0; accent-color: #225c42; }
    .availability { font-weight: 700; }
    .event-entry { margin: 1rem 0; }
    .event-card { border: 1px solid #6c8470; border-radius: .65rem;
                  transition: background-color 150ms ease, transform 150ms ease, box-shadow 150ms ease; }
    [data-theme="dark"] .event-card { border-color: #5c7866; }
    .event-card .event-summary { display: flex; width: 100%; flex-wrap: wrap; align-items: center; gap: .55rem 1rem;
                                 padding: 1rem; border: 0; border-radius: .65rem; text-align: start;
                                 background: transparent; color: inherit; }
    .event-title { flex: 1 1 13rem; margin: 0; font-size: 1.2rem; font-weight: 700; overflow-wrap: anywhere; }
    .event-card .availability { margin-inline-start: auto; }
    .event-chevron { width: .55rem; height: .55rem; border: solid currentColor; border-width: 0 2px 2px 0;
                     margin: 0 .3rem .25rem; transform: rotate(45deg); }
    .event-summary[aria-expanded="true"] .event-chevron { transform: rotate(225deg); margin-bottom: -.25rem; }
    .event-entry[hidden], .event-details[hidden] { display: none; }
    .event-details { margin: 0 1rem; padding-bottom: 1rem; border-top: 1px solid #829382; }
    .event-description { white-space: pre-wrap; overflow-wrap: anywhere; }
    .event-entry:not(.hover-paused):hover .event-card {
      background-color: #d6ebd8; box-shadow: 0 6px 18px rgb(25 49 37 / 15%);
    }
    [data-theme="dark"] .event-entry:not(.hover-paused):hover .event-card { background-color: #2d5040; }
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
    .attendance-status {
      display: inline-block; margin-inline-start: .35rem; padding: .15rem .55rem;
      border-radius: 1rem; font-size: .9em; font-weight: 700;
    }
    .attendance-status.attended { background: #d9f2e3; color: #15482c; }
    .attendance-status.absent { background: #fbe2de; color: #792b24; }
    dialog { width: min(28rem, 100% - 2rem); border: 1px solid #d7e3dc; border-radius: 1rem;
             padding: clamp(1rem, 5vw, 1.5rem); color: inherit; overflow-wrap: anywhere; }
    dialog::backdrop { background: rgb(25 49 37 / 56%); }
    dialog h2 { margin-top: 0; }
    a { color: #225c42; }
    .button { text-decoration: none; }
    dt { font-weight: 650; }
    dd { margin: 0 0 .6rem; }
    .profile-activity { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(11rem, 100%), 1fr));
                        gap: .5rem 1.25rem; }
    [role="alert"] { color: #9b3022; }
    .toolbar { margin-bottom: 1rem; }
    .alert-return { display: inline-grid; place-items: center; min-width: 2.75rem; min-height: 2.75rem;
                    font-size: 1.4rem; text-decoration: none; }
    .theme-switch { display: inline-flex; align-items: center; flex: none; gap: .55rem;
                    margin-inline-start: auto; min-height: 2.25rem; cursor: pointer; }
    .theme-switch[hidden] { display: none; }
    :focus-visible { outline: 2px solid #225c42; outline-offset: 3px; }

    :root[data-theme="dark"] { color-scheme: dark; }
    [data-theme="dark"] body { background: #101b15; color: #e8f3eb; }
    [data-theme="dark"] body::before { filter: brightness(.42); }
    [data-theme="dark"] main,
    [data-theme="dark"] dialog { background-color: #182b21; color: #e8f3eb; border-color: #5c7866; }
    [data-theme="dark"] :is(.login-page main, main.app-panel) {
      background-color: rgb(17 37 27 / 85%);
      box-shadow: 0 12px 32px rgb(0 0 0 / 32%);
    }
    [data-theme="dark"] article { border-color: #5c7866; }
    [data-theme="dark"] .app-panel .alert-unread { background-color: #254636; border-inline-start-color: #a8d9b4; }
    [data-theme="dark"] :is(input, textarea, select) { background-color: #0e1c14; color: #e8f3eb; border-color: #779684; }
    [data-theme="dark"] [role="status"] { background-color: #254636; }
    [data-theme="dark"] [role="alert"] { color: #ffbdb1; }
    [data-theme="dark"] .time-note { color: #bed5c5; }
    [data-theme="dark"] a:not(.button) { color: #b7eac4; }
    [data-theme="dark"] :is(button, .button) { background-color: #a8d9b4; color: #132b1c; }
    [data-theme="dark"] .danger-button { background-color: #8d352b; color: #fff5f3; }
    [data-theme="dark"] .event-card .event-summary { background: transparent; color: inherit; }
    [data-theme="dark"] .secondary-button {
      background-color: #294737; color: #e8f3eb; border-color: #83a792;
    }
    [data-theme="dark"] .attendance-status.attended { background: #234f39; color: #d3f7e1; }
    [data-theme="dark"] .attendance-status.absent { background: #63362f; color: #ffe1db; }
    [data-theme="dark"] dialog::backdrop { background: rgb(0 0 0 / 65%); }
    [data-theme="dark"] :focus-visible { outline-color: #b7eac4; }

    .site-nav {
      --nav-ink: #153423;
      --nav-hover-ink: #134831;
      --nav-hover-fill: #ecf6ee;
      --nav-active-ink: #143d29;
      --nav-active-fill: #d3eedd;
      --nav-active-hover: #c4e5d0;
      --nav-active-border: #6b967a;
      display: flex; align-items: center; flex-wrap: wrap; gap: .3rem .5rem;
    }
    [data-theme="dark"] .site-nav {
      --nav-ink: #d4ecd9;
      --nav-hover-ink: #f2fff4;
      --nav-hover-fill: #2d4c3a;
      --nav-active-ink: #effff3;
      --nav-active-fill: #365c46;
      --nav-active-hover: #49765a;
      --nav-active-border: #9bc7a8;
    }
    .site-nav a,
    [data-theme="dark"] .site-nav a {
      color: var(--nav-link-ink, var(--nav-ink));
      border: 1px solid transparent; border-radius: .55rem;
      padding: .4rem .7rem; text-decoration: none; font-weight: 600;
      transition: color 150ms ease, background-color 150ms ease, transform 150ms ease;
    }
    .site-nav a[aria-current="page"] {
      --nav-link-ink: var(--nav-active-ink);
      background-color: var(--nav-active-fill); border-color: var(--nav-active-border);
    }
    .site-nav a:is(:hover, :focus-visible) {
      --nav-link-ink: var(--nav-hover-ink);
      background-color: var(--nav-hover-fill);
    }
    .site-nav a[aria-current="page"]:is(:hover, :focus-visible) {
      background-color: var(--nav-active-hover);
    }
    .site-nav a:hover { transform: scale(1.06); }
    .alert-count {
      display: inline-block; margin-inline-start: .3rem; padding-inline: .4rem;
      border-radius: 1rem; font-size: .85em; font-variant-numeric: tabular-nums;
      background: var(--nav-active-fill); color: var(--nav-active-ink);
    }
    .event-entry:not(.hover-paused):hover .event-card:not(.is-expanded) { transform: scale(1.02); }
    @media (prefers-reduced-motion: reduce) {
      .site-nav a, .event-card { transition: none; }
    }

    .theme-switch input { appearance: none; position: relative; width: 2.65rem; height: 1.45rem;
                          border: 1px solid #738f7c; border-radius: 1rem;
                          margin: 0; padding: 0; background-color: #dce8de; cursor: pointer; }
    .theme-switch input::after { content: ""; position: absolute; top: 50%; inset-inline-start: .18rem;
                                 width: .94rem; height: .94rem; border-radius: 50%;
                                 background-color: #225c42; transform: translateY(-50%); }
    .theme-switch input:checked { background-color: #225c42; border-color: #a8d9b4; }
    .theme-switch input:checked::after { inset-inline-start: auto; inset-inline-end: .18rem; background-color: white; }
    @media (forced-colors: active) {
      .theme-switch input { appearance: auto; }
      .theme-switch input::after { display: none; }
    }
  </style>
</head>
<body${pageClass ? ` class="${pageClass}"` : ""}>
  <main${navigation ? ' class="app-panel"' : ""}>
    ${navigation ? `<div class="toolbar">
      ${navigation}
      ${showThemeSwitch ? `<label class="theme-switch" hidden>
        <span>Dark mode</span>
        <input type="checkbox" role="switch">
      </label>` : ""}
    </div>` : ""}
    ${content}
  </main>
</body>
</html>`;
}

function signedInLayout(title, content, role, activePage, unreadAlerts = 0) {
  const links = [
    ["/events.html", "Event Board"],
    role === "charity" ? ["/charity/shifts", "My Posted Shifts"] : ["/registrations", "My Registrations"],
    ...(role === "student" ? [["/alerts", "Alerts"]] : []),
    ["/profile", "Profile"]
  ];
  const navigation = `<nav class="site-nav" aria-label="Main navigation">
    ${links.map(([href, label]) => {
      const showCount = href === "/alerts" && unreadAlerts > 0;
      const alertLabel = showCount ? ` aria-label="Alerts, ${unreadAlerts} unread"` : "";
      const badge = showCount ? ` <span class="alert-count" aria-hidden="true">${unreadAlerts}</span>` : "";
      return `<a href="${href}"${href === activePage ? ' aria-current="page"' : ""}${alertLabel}>${label}${badge}</a>`;
    }).join("")}
  </nav>`;
  return layout(title, content, "", navigation, activePage === "/profile");
}

function categoryOptions(selected) {
  return eventCategories.map((category) =>
    `<option${category === selected ? " selected" : ""}>${category}</option>`
  ).join("");
}

function formatHours(minutes) {
  return new Intl.NumberFormat("en-AU", { maximumFractionDigits: 2 }).format(minutes / 60);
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
    <p>New here? <a href="/register">Create an account</a></p>`, "login-page");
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

function shiftRow(shift, label, content, expanded = false) {
  const panelId = `event-details-${shift.event_id}`;
  return `<div class="event-entry" data-shift-url="/shifts/${shift.event_id}">
    <div class="event-card${expanded ? " is-expanded" : ""}">
      <button class="event-summary" type="button" aria-expanded="${expanded}" aria-controls="${panelId}">
        <span class="event-title">${escapeHtml(shift.title)}</span>
        <span class="availability">${escapeHtml(label)}</span>
        <span class="event-chevron" aria-hidden="true"></span>
      </button>
      <div class="event-details" id="${panelId}"${expanded ? "" : " hidden"}>
        ${content}
      </div>
      <noscript><a href="/shifts/${shift.event_id}">View shift details</a></noscript>
    </div>
  </div>`;
}

function shiftRowDetails(shift, extra = "") {
  return `<p class="event-description">${escapeHtml(shift.description)}</p>
    <dl>
      <dt>Date and time</dt><dd class="event-schedule">${shiftSchedule(shift)}</dd>
      <dt>Location</dt><dd class="event-location">${escapeHtml(shift.location)}</dd>
      <dt>Category</dt><dd class="event-category">${escapeHtml(shift.category ?? "Other")}</dd>
      ${extra}
    </dl>`;
}

function createShiftRowBinder(list) {
  const closeRows = new Map();

  return function bindShiftRow(row, onToggle) {
    const summary = row.querySelector(".event-summary");
    const panel = row.querySelector(".event-details");
    const surface = row.querySelector(".event-card");

    function setExpanded(expanded) {
      panel.hidden = !expanded;
      summary.setAttribute("aria-expanded", String(expanded));
      surface.classList.toggle("is-expanded", expanded);
      onToggle?.(expanded);
    }

    function closeRow() {
      if (panel.hidden) return;
      row.classList.add("hover-paused");
      setExpanded(false);
    }

    closeRows.set(row, closeRow);
    summary.addEventListener("click", () => {
      if (panel.hidden) {
        for (const other of list.children) {
          if (other !== row) closeRows.get(other)?.();
        }
        setExpanded(true);
      } else {
        closeRow();
      }
    });
    row.addEventListener("pointermove", () => row.classList.remove("hover-paused"));
  };
}

function timedNotice(message, parameter) {
  return `<p role="status">${escapeHtml(message)}</p>
    <script>
      (() => {
        const notice = document.currentScript.previousElementSibling;
        setTimeout(() => notice.remove(), 6000);
        const url = new URL(window.location.href);
        url.searchParams.delete(${JSON.stringify(parameter)});
        history.replaceState(history.state, "", url);
      })();
    </script>`;
}

function eventBoard(events, user, posted, { query, availableOnly, category = "", postToken, unreadAlerts }) {
  const cards = events.map((event) => {
    const spots = event.spots_left;
    const availability = spots === 0 ? "Full" : `${spots} ${spots === 1 ? "spot" : "spots"} left`;
    const shiftUrl = `/shifts/${event.event_id}`;
    return shiftRow(event, availability, `
      ${shiftRowDetails(event, `<dt>Places available</dt><dd class="event-places">${availability}</dd>`)}
      <p class="event-status" role="status" tabindex="-1"></p>
      ${user.role === "student" ? `<form action="${shiftUrl}/register" method="post" hidden>
        <input type="hidden" name="post_token" value="${escapeHtml(postToken)}">
        <button type="submit">Register for this shift</button>
      </form>` : ""}`);
  }).join("");

  const filtered = Boolean(query || availableOnly || category);
  return signedInLayout("Event Board", `
    <h1>Event Board</h1>
    <p>Welcome, <strong>${escapeHtml(user.name)}</strong>!</p>
    ${posted ? timedNotice("Your volunteer shift was published.", "posted") : ""}
    <form class="event-search" action="/events.html" method="get" role="search" aria-label="Find volunteer shifts">
      <div class="event-query">
        <label for="event-query">Search events</label>
        <input id="event-query" name="q" type="search" placeholder="Name, location or keyword"
               maxlength="100" value="${escapeHtml(query)}">
      </div>
      <div class="event-query">
        <label for="event-category">Category</label>
        <select id="event-category" name="category" style="margin-bottom: 0">
          <option value="">All categories</option>
          ${categoryOptions(category)}
        </select>
      </div>
      <label class="available-filter">
        <input id="event-available" name="available" type="checkbox" value="1"${availableOnly ? " checked" : ""}> Spots available only
      </label>
      <button type="submit">Search</button>
      ${filtered ? '<a href="/events.html">Clear filters</a>' : ""}
    </form>
    <div id="event-cards">${cards}</div>
    <p id="empty-board"${cards ? " hidden" : ""}>${filtered ? "No events match your filters." : "No upcoming events."}</p>
    <script>
      (() => {
        for (const id of ["event-category", "event-available"]) {
          const filter = document.getElementById(id);
          filter.addEventListener("change", () => filter.form.requestSubmit());
        }

        ${createShiftRowBinder}
        const cards = document.getElementById("event-cards");
        const bindShiftRow = createShiftRowBinder(cards);
        const empty = document.getElementById("empty-board");
        const availableOnly = ${availableOnly};
        const actionLabels = ${JSON.stringify(shiftActions)};

        for (const card of cards.children) {
          const panel = card.querySelector(".event-details");
          const status = card.querySelector(".event-status");
          const form = card.querySelector("form");
          const registerButton = form?.querySelector("button");
          let pending = false;
          let hideWhenClosed = false;

          function updateVisibility() {
            if (!panel.hidden || !hideWhenClosed) return;
            const hadFocus = card.contains(document.activeElement);
            card.hidden = true;
            empty.hidden = [...cards.children].some((item) => !item.hidden);
            if (hadFocus) document.getElementById("event-query").focus();
          }

          async function refreshShift(register = false) {
            if (pending) return;
            pending = true;
            if (registerButton) registerButton.disabled = true;
            status.textContent = register ? "Saving…" : "Checking availability…";

            try {
              const response = await fetch(register ? form.action : card.dataset.shiftUrl, {
                headers: { Accept: "application/json" },
                ...(register ? { method: "POST", body: new URLSearchParams(new FormData(form)) } : {})
              });
              const shift = await response.json();
              if (!response.ok) {
                hideWhenClosed = response.status === 404;
                if (form) form.hidden = true;
                status.textContent = shift.message;
                if (register && !panel.hidden) status.focus();
                return;
              }

              card.querySelector(".event-description").textContent = shift.description;
              card.querySelector(".event-schedule").textContent = shift.schedule;
              card.querySelector(".event-location").textContent = shift.location;
              card.querySelector(".event-category").textContent = shift.category;
              card.querySelector(".event-places").textContent = shift.spots + " of " + shift.capacity;
              card.querySelector(".availability").textContent = shift.spots === 0
                ? "Full" : shift.spots + (shift.spots === 1 ? " spot left" : " spots left");
              hideWhenClosed = shift.closed || (availableOnly && shift.spots === 0);
              status.textContent = shift.message;
              if (form) {
                form.hidden = !shift.action;
                if (shift.action) {
                  form.action = card.dataset.shiftUrl + "/" + shift.action;
                  registerButton.textContent = actionLabels[shift.action];
                }
              }
              if (register && !panel.hidden) status.focus();
            } catch {
              status.textContent = register
                ? "Could not save your choice. Try again."
                : "Could not check availability. Close and reopen this shift to try again.";
            } finally {
              pending = false;
              if (registerButton) registerButton.disabled = false;
              updateVisibility();
            }
          }

          bindShiftRow(card, (opening) => {
            if (opening) refreshShift();
            else updateVisibility();
          });

          form?.addEventListener("submit", (event) => {
            event.preventDefault();
            refreshShift(true);
          });
        }
      })();
    </script>`,
  user.role, "/events.html", unreadAlerts);
}

function profilePage(account, postToken, activity, { error = "", saved = false, name = account.name, unreadAlerts } = {}) {
  const { nextShift } = activity;
  const activityDetails = account.role === "charity" ? `
    <div><dt>Upcoming shifts</dt><dd>${activity.upcoming}</dd></div>
    <div><dt>Completed shifts</dt><dd>${activity.completed}</dd></div>
    <div><dt>Upcoming registrations</dt><dd>${activity.upcoming_registrations}</dd></div>` : `
    <div><dt>Total volunteer hours</dt><dd>${formatHours(activity.credited_minutes)}</dd></div>
    <div><dt>Shifts attended</dt><dd>${activity.attended}</dd></div>
    <div><dt>Next booked shift</dt><dd>${nextShift ? `
      <a href="/shifts/${nextShift.event_id}">${escapeHtml(nextShift.title)}</a><br>
      ${shiftSchedule(nextShift)}<br>
      ${escapeHtml(nextShift.location)}` : "No upcoming bookings."}</dd></div>`;

  return signedInLayout("Profile", `
    <h1>Profile</h1>
    ${saved ? '<p role="status">Profile updated.</p>' : ""}
    ${error ? `<p role="alert">${escapeHtml(error)}</p>` : ""}
    <dl>
      <dt>Email address</dt><dd>${escapeHtml(account.email)}</dd>
      <dt>Account type</dt><dd>${account.role === "charity" ? "Charity worker" : "Student"}</dd>
    </dl>
    <section aria-labelledby="profile-activity-heading">
      <h2 id="profile-activity-heading">Activity Summary</h2>
      <dl class="profile-activity">${activityDetails}</dl>
    </section>
    <form action="/profile" method="post">
      <input name="post_token" type="hidden" value="${escapeHtml(postToken)}">
      <label for="display-name">Display name</label>
      <input id="display-name" name="name" autocomplete="name" maxlength="100" value="${escapeHtml(name)}" required>
      <button type="submit">Save name</button>
    </form>
    <form class="shift-actions" action="/logout" method="post">
      <button class="secondary-button" type="submit">Sign Out</button>
    </form>
    <script>
      const themeControl = document.querySelector(".theme-switch");
      const themeSwitch = themeControl.querySelector("input");
      const root = document.documentElement;

      themeSwitch.checked = root.dataset.theme === "dark";
      themeSwitch.addEventListener("change", () => {
        root.dataset.theme = themeSwitch.checked ? "dark" : "light";
        try {
          localStorage.setItem("volunteer-board-theme", root.dataset.theme);
        } catch {
          // The current page still uses the selected theme.
        }
      });
      themeControl.hidden = false;
    </script>`, account.role, "/profile", unreadAlerts);
}

function charityShiftForm(postToken, fields = {}, message = "", eventId = null) {
  const heading = eventId ? "Edit Volunteer Shift" : "Post a Volunteer Shift";
  const action = eventId ? `/charity/shifts/${eventId}/edit` : "/charity/post";
  const value = (name) => escapeHtml(fields[name] ?? "");
  const timezone = escapeHtml(Intl.DateTimeFormat().resolvedOptions().timeZone);
  return signedInLayout(heading, `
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

      <label for="category">Event category</label>
      <select id="category" name="category" required>
        <option value="">Choose a category</option>
        ${categoryOptions(fields.category)}
      </select>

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
    </form>`, "charity");
}

function myRegistrationsPage(bookings, now, postToken, waiting = [], unreadAlerts) {
  const minutes = bookings.reduce((total, booking) => total + (booking.credited_minutes ?? 0), 0);
  const waitlistCards = waiting.map((shift) => shiftRow(shift, "Waitlisted", `
    ${shiftRowDetails(shift)}
    <div class="shift-actions">
      <a class="button secondary-button" href="/shifts/${shift.event_id}">Check availability</a>
      <form action="/shifts/${shift.event_id}/leave-waitlist" method="post">
        <input name="post_token" type="hidden" value="${escapeHtml(postToken)}">
        <input name="return_to" type="hidden" value="registrations">
        <button type="submit">Leave waitlist</button>
      </form>
    </div>`)).join("");
  const cards = bookings.map((booking) => {
    const upcoming = !booking.deleted_at && booking.starts_at > now;
    const label = booking.attendance === "attended" ? "Attended"
      : booking.attendance === "absent" ? "Absent"
      : upcoming ? "Registered" : booking.ends_at <= now ? "Attendance pending" : "In progress";

    return shiftRow(booking, label, `
      ${shiftRowDetails(booking)}
      ${booking.attendance === "attended" ? `<p><strong>${formatHours(booking.credited_minutes)} hours credited</strong></p>` : ""}
      ${upcoming ? `<button class="danger-button" type="button" data-event-id="${booking.event_id}">Cancel registration</button>` : ""}`);
  }).join("");

  return signedInLayout("My Registrations", `
    <h1>My Registrations</h1>
    <p><strong>Total volunteer hours:</strong> ${formatHours(minutes)}</p>
    <p id="cancellation-status" role="status" tabindex="-1"></p>
    <div id="bookings" data-post-token="${escapeHtml(postToken)}">${cards}</div>
    <p id="no-bookings"${bookings.length ? " hidden" : ""}>You have no shift registrations.</p>
    ${waitlistCards ? `<h2>My Waitlist</h2><div id="my-waitlist">${waitlistCards}</div>` : ""}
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

      ${createShiftRowBinder}
      const bindShiftRow = createShiftRowBinder(bookings);
      for (const card of bookings.children) bindShiftRow(card);
      const waiting = document.getElementById("my-waitlist");
      if (waiting) {
        const bindWaitlistRow = createShiftRowBinder(waiting);
        for (const card of waiting.children) bindWaitlistRow(card);
      }

      for (const button of bookings.querySelectorAll("button[data-event-id]")) {
        button.addEventListener("click", () => {
          selectedButton = button;
          shiftName.textContent = button.closest(".event-entry").querySelector(".event-title").textContent.trim();
          dialog.returnValue = "";
          dialog.showModal();
        });
      }

      dialog.addEventListener("close", async () => {
        const button = selectedButton;
        selectedButton = null;
        if (!button || dialog.returnValue !== "confirm") return;

        const card = button.closest(".event-entry");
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
    </script>`, "student", "/registrations", unreadAlerts);
}

function myPostedShiftsPage(shifts, postToken, notice, expandedShift) {
  const now = new Date().toISOString();
  const cards = shifts.map((shift) => {
    const complete = shift.ends_at <= now;
    const roster = shift.students.map((student) => {
      const status = student.attendance === "attended" ? "Attended"
        : student.attendance === "absent" ? "Absent" : "Unmarked";
      return `<li id="attendance-${student.registration_id}">
      <strong>${escapeHtml(student.name)}</strong>
      ${complete ? `<span class="attendance-status ${status.toLowerCase()}">${status}</span>
        <form class="shift-actions" action="/charity/attendance/${student.registration_id}" method="post">
          <input name="post_token" type="hidden" value="${escapeHtml(postToken)}">
          <button class="secondary-button" name="attendance" value="attended">Mark attended</button>
          <button class="secondary-button" name="attendance" value="absent">Mark absent</button>
        </form>` : ""}
    </li>`;
    }).join("");

    const availability = `${shift.students.length} of ${shift.capacity} filled`;
    const waiting = shift.starts_at > now && shift.waitlist_count > 0
      ? ` · ${shift.waitlist_count} waiting`
      : "";
    return shiftRow(shift, availability + waiting, `
      ${shiftRowDetails(shift)}
      ${roster ? `<h3>Registered students</h3><ul>${roster}</ul>` : "<p>No students have registered yet.</p>"}
      <div class="shift-actions">
        <a class="button secondary-button" href="/charity/shifts/${shift.event_id}/edit">Edit shift</a>
        <form action="/charity/shifts/${shift.event_id}/delete" method="post"
              onsubmit="return window.confirm('Delete this shift? It will be removed from the Event Board and student bookings.')">
          <input name="post_token" type="hidden" value="${escapeHtml(postToken)}">
          <button class="danger-button" type="submit">Delete shift</button>
        </form>
      </div>
    `, shift.event_id === expandedShift);
  }).join("");

  return signedInLayout("My Posted Shifts", `
    <div class="board-heading">
      <h1>My Posted Shifts</h1>
      <a class="button" href="/charity/post">+ Post a Shift</a>
    </div>
    ${notice === "updated" ? '<p role="status">Volunteer shift updated.</p>' : ""}
    ${notice === "attendance" ? '<p role="status">Attendance saved.</p>' : ""}
    ${notice === "deleted" ? timedNotice("Volunteer shift deleted.", "notice") : ""}
    <div id="posted-shifts">${cards}</div>
    ${cards ? "" : "<p>You haven’t posted any shifts yet.</p>"}
    <script>
      ${createShiftRowBinder}
      const postedShifts = document.getElementById("posted-shifts");
      const bindShiftRow = createShiftRowBinder(postedShifts);
      for (const row of postedShifts.children) bindShiftRow(row);
    </script>`, "charity", "/charity/shifts");
}

function alertsPage(alerts, postToken, unreadAlerts) {
  const entries = alerts.map((alert) => {
    const action = alert.read_at
      ? (alert.deleted_at ? "" : `<a href="/shifts/${alert.event_id}?from=alerts">View shift</a>`)
      : `<form action="/alerts/open" method="post">
        <input name="post_token" type="hidden" value="${escapeHtml(postToken)}">
        <input name="alert_id" type="hidden" value="${alert.alert_id}">
        <button class="secondary-button" type="submit">${alert.deleted_at ? "Mark as read" : "View shift"}</button>
      </form>`;
    return `<article${alert.read_at ? "" : ' class="alert-unread"'}>
      <p>${alert.read_at ? "" : "<strong>New</strong> · "}${escapeHtml(alert.message)}</p>
      ${action}
    </article>`;
  }).join("");

  return signedInLayout("Alerts", `
    <h1>Alerts</h1>
    ${unreadAlerts > 0 ? `<form action="/alerts/read" method="post">
      <input name="post_token" type="hidden" value="${escapeHtml(postToken)}">
      <button type="submit">Mark all as read</button>
    </form>` : ""}
    ${entries || "<p>You have no shift alerts yet.</p>"}
    <script>
      window.addEventListener("pageshow", (event) => {
        if (event.persisted) window.location.reload();
      });
    </script>`, "student", "/alerts", unreadAlerts);
}

function shiftPage(event, role, postToken, details, fromAlerts, unreadAlerts) {
  const originQuery = fromAlerts ? "?from=alerts" : "";
  const registration = details.action ? `<form action="/shifts/${event.event_id}/${details.action}${originQuery}" method="post">
      <input name="post_token" type="hidden" value="${escapeHtml(postToken)}">
      <button type="submit">${shiftActions[details.action]}</button>
    </form>` : "";

  return signedInLayout("Shift Details", `
    ${fromAlerts ? '<a class="alert-return" href="/alerts" aria-label="Return to Alerts">←</a>' : ""}
    <h1>${escapeHtml(event.title)}</h1>
    ${shiftRowDetails(event, `<dt>Places available</dt><dd>${details.spots} of ${details.capacity}</dd>`)}
    ${details.message ? `<p>${escapeHtml(details.message)}</p>` : ""}
    ${registration}`, role, undefined, unreadAlerts);
}

module.exports = {
  layout, loginPage, registerPage, eventBoard, shiftPage, shiftSchedule, charityShiftForm,
  myRegistrationsPage, myPostedShiftsPage, profilePage, alertsPage, eventCategories
};
