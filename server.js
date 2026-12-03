const http = require("node:http");
const { randomBytes } = require("node:crypto");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { db, verifyPassword, hashPassword } = require("./db");
const {
  layout, loginPage, registerPage, eventBoard, shiftPage, shiftSchedule, charityShiftForm,
  myRegistrationsPage, myPostedShiftsPage, profilePage
} = require("./pages");

const host = "127.0.0.1";
const port = 3001;
const baseUrl = `http://${host}:${port}`;
const sessionSeconds = 60 * 60;
const sessions = new Map();
const backgrounds = new Map([
  ["/assets/login-background.png", "login-background.png"],
  ["/assets/page-background.png", "page-background.png"]
]);

function redirect(res, location) {
  res.writeHead(303, { Location: location });
  res.end();
}

function sendPage(res, page, status = 200) {
  res.writeHead(status, { "Content-Type": "text/html; charset=utf-8" });
  res.end(page);
}

function sendJson(res, body, status = 200) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function sessionCookie(token, maxAge) {
  return `volunteer_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

async function readForm(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= limit) chunks.push(chunk);
  }
  if (size > limit) return null;
  return new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
}

function localDateTimeField(date) {
  const localTime = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localTime.toISOString().slice(0, 16);
}

function parseEventTime(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  // Compare the entered wall time against the parsed value to catch rolled-over dates.
  return localDateTimeField(date) === value ? date : null;
}

function getShift(eventId, userId) {
  return db.prepare(`
    SELECT events.*,
      (SELECT COUNT(*) FROM registrations WHERE event_id = events.event_id) AS registration_count,
      EXISTS (SELECT 1 FROM registrations WHERE event_id = events.event_id AND user_id = ?) AS is_registered
    FROM events WHERE event_id = ? AND deleted_at IS NULL
  `).get(userId, eventId);
}

function shiftDetails(event, role) {
  const spots = Math.max(0, event.capacity - event.registration_count);
  const closed = event.starts_at <= new Date().toISOString();
  const registered = Boolean(event.is_registered);
  let message = "";
  if (registered) message = "You’re registered for this shift.";
  else if (closed) message = "Registration is closed.";
  else if (!spots) message = "This shift is full.";
  else if (role !== "student") message = "Students can register for this shift.";

  return {
    title: event.title, description: event.description, location: event.location,
    schedule: shiftSchedule(event), spots, capacity: event.capacity, closed,
    canRegister: role === "student" && !closed && !registered && spots > 0,
    message
  };
}

async function handleRequest(req, res) {
  const url = new URL(req.url, baseUrl);
  const pathname = url.pathname;
  const shiftPath = /^\/shifts\/([1-9]\d*)(\/register)?$/.exec(pathname);
  const shiftJson = shiftPath && req.headers.accept === "application/json";
  const background = backgrounds.get(pathname);

  if (background && (req.method === "GET" || req.method === "HEAD")) {
    const bytes = await readFile(path.join(__dirname, "assets", background));
    res.writeHead(200, {
      "Content-Type": "image/png",
      "Content-Length": bytes.length,
      "Cache-Control": "public, max-age=86400"
    });
    return res.end(req.method === "HEAD" ? undefined : bytes);
  }

  const cancellingBooking = pathname === "/registrations/cancel" && req.method === "POST";
  const token = req.headers.cookie?.match(/(?:^|;\s*)volunteer_session=([\da-f]+)(?:;|$)/)?.[1];
  const session = sessions.get(token);
  const user = session?.expiresAt > Date.now() ? session.user : null;

  if (session && !user) sessions.delete(token);

  if (req.method === "GET" && (pathname === "/" || pathname === "/index.html")) {
    if (user) return redirect(res, "/events.html");
    return sendPage(res, loginPage("", url.searchParams.get("registered") === "1"));
  }

  if (req.method === "POST" && pathname === "/login") {
    const form = await readForm(req, 4096);
    if (!form) return sendPage(res, loginPage("The form is too large."), 413);

    const email = form.get("email")?.trim();
    const password = form.get("password") ?? "";
    const account = email && db.prepare(`
      SELECT user_id, name, role, password_hash FROM users WHERE email = ?
    `).get(email);

    if (!account || !verifyPassword(password, account.password_hash)) {
      return sendPage(res, loginPage("Incorrect email or password."), 401);
    }

    if (token) sessions.delete(token);
    const newToken = randomBytes(32).toString("hex");
    const accountUser = { id: account.user_id, name: account.name, role: account.role };
    sessions.set(newToken, {
      user: accountUser,
      postToken: randomBytes(32).toString("hex"),
      expiresAt: Date.now() + sessionSeconds * 1000
    });
    res.setHeader("Set-Cookie", sessionCookie(newToken, sessionSeconds));
    return redirect(res, "/events.html");
  }

  if (pathname === "/register" && (req.method === "GET" || req.method === "POST")) {
    if (user) return redirect(res, "/events.html");
    if (req.method === "GET") return sendPage(res, registerPage());

    const form = await readForm(req, 8192);
    if (!form) return sendPage(res, registerPage("The form is too large."), 413);

    const name = form.get("name")?.trim() ?? "";
    const email = form.get("email")?.trim().toLowerCase() ?? "";
    const password = form.get("password") ?? "";
    const role = form.get("role") ?? "";
    const fields = { name, email, role };
    const invalid = (message) => sendPage(res, registerPage(message, fields), 400);

    if (!name || name.length > 100) return invalid("Enter a name up to 100 characters.");
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return invalid("Enter a valid email address.");
    }
    if (password.length < 8 || password.length > 128) {
      return invalid("Use a password between 8 and 128 characters.");
    }
    if (role !== "student" && role !== "charity") {
      return invalid("Choose Student or Charity worker.");
    }

    const result = db.prepare(`
      INSERT INTO users (name, email, password_hash, role)
      VALUES (?, ?, ?, ?)
      ON CONFLICT (email) DO NOTHING
    `).run(name, email, hashPassword(password), role);

    if (result.changes === 0) {
      return sendPage(res, registerPage("An account already uses that email.", fields), 409);
    }

    return redirect(res, "/?registered=1");
  }

  if (!user && cancellingBooking) {
    return sendJson(res, { message: "Your session has ended. Sign in again to cancel your registration." }, 401);
  }
  if (!user && shiftJson) return sendJson(res, { message: "Sign in again to continue." }, 401);
  if (!user) return redirect(res, "/");

  if (req.method === "POST" && pathname === "/logout") {
    sessions.delete(token);
    res.setHeader("Set-Cookie", sessionCookie("", 0));
    return redirect(res, "/");
  }

  if (pathname === "/profile" && (req.method === "GET" || req.method === "POST")) {
    const account = db.prepare("SELECT name, email, role FROM users WHERE user_id = ?").get(user.id);
    if (!account) {
      sessions.delete(token);
      res.setHeader("Set-Cookie", sessionCookie("", 0));
      return redirect(res, "/");
    }

    const { postToken } = session;
    if (req.method === "GET") {
      return sendPage(res, profilePage(account, postToken, { saved: url.searchParams.get("saved") === "1" }));
    }

    const form = await readForm(req, 4096);
    if (!form) return sendPage(res, profilePage(account, postToken, { error: "The form is too large." }), 413);
    if (form.get("post_token") !== postToken) {
      return sendPage(res, profilePage(account, postToken, { error: "Reload Profile and try again." }), 403);
    }

    const name = form.get("name")?.trim() ?? "";
    if (!name || name.length > 100) {
      return sendPage(res, profilePage(account, postToken, { name, error: "Enter a name up to 100 characters." }), 400);
    }

    db.prepare("UPDATE users SET name = ? WHERE user_id = ?").run(name, user.id);
    for (const activeSession of sessions.values()) {
      if (activeSession.user.id === user.id) activeSession.user.name = name;
    }
    return redirect(res, "/profile?saved=1");
  }

  if (req.method === "GET" && pathname === "/events.html") {
    const query = (url.searchParams.get("q") ?? "").slice(0, 100).trim();
    const search = query.toLocaleLowerCase("en-AU");
    const availableOnly = url.searchParams.get("available") === "1";
    const events = db.prepare(`
      SELECT event_id, title, description, location, starts_at, ends_at,
        MAX(0, capacity - (SELECT COUNT(*) FROM registrations WHERE event_id = events.event_id)) AS spots_left
      FROM events WHERE deleted_at IS NULL AND starts_at > ? ORDER BY starts_at
    `).all(new Date().toISOString()).filter((event) =>
      (!availableOnly || event.spots_left > 0) &&
      (!search || [event.title, event.location].some((value) => value.toLocaleLowerCase("en-AU").includes(search)))
    );

    const posted = user.role === "charity" && url.searchParams.get("posted") === "1";
    return sendPage(res, eventBoard(events, user, posted, { query, availableOnly, postToken: session.postToken }));
  }

  if (pathname === "/registrations" && req.method === "GET") {
    if (user.role !== "student") {
      return sendPage(res, layout("Access denied", `
        <h1>Student account required</h1>
        <a href="/events.html">Back to Event Board</a>`), 403);
    }

    const now = new Date().toISOString();
    const bookings = db.prepare(`
      SELECT events.event_id, title, description, location, starts_at, ends_at
      FROM registrations
      JOIN events ON events.event_id = registrations.event_id
      WHERE registrations.user_id = ? AND events.deleted_at IS NULL
      ORDER BY starts_at <= ?, starts_at, events.event_id
    `).all(user.id, now);

    return sendPage(res, myRegistrationsPage(bookings, now, session.postToken));
  }

  if (cancellingBooking) {
    if (user.role !== "student") {
      return sendJson(res, { message: "A student account is required." }, 403);
    }

    const form = await readForm(req, 4096);
    if (!form) return sendJson(res, { message: "The form is too large." }, 413);
    if (form.get("post_token") !== session.postToken) {
      return sendJson(res, { message: "Reload My Registrations and try again." }, 403);
    }

    const eventId = form.get("event_id") ?? "";
    if (!/^[1-9]\d*$/.test(eventId) || !Number.isSafeInteger(Number(eventId))) {
      return sendJson(res, { message: "Invalid shift ID." }, 400);
    }

    const result = db.prepare(`
      DELETE FROM registrations
      WHERE user_id = ? AND event_id IN (
        SELECT event_id FROM events WHERE event_id = ? AND deleted_at IS NULL AND starts_at > ?
      )
    `).run(user.id, Number(eventId), new Date().toISOString());

    if (result.changes === 0) {
      return sendJson(res, { message: "This registration is no longer available to cancel." }, 409);
    }

    return sendJson(res, { message: "Registration cancelled." });
  }

  if (pathname === "/charity/shifts" && req.method === "GET") {
    if (user.role !== "charity") {
      return sendPage(res, layout("Access denied", `
        <h1>Charity account required</h1>
        <a href="/events.html">Back to Event Board</a>`), 403);
    }

    const rows = db.prepare(`
      SELECT events.event_id, title, description, location, starts_at, ends_at, capacity,
        students.name AS student_name
      FROM events
      LEFT JOIN registrations ON registrations.event_id = events.event_id
      LEFT JOIN users AS students ON students.user_id = registrations.user_id
      WHERE events.created_by = ? AND events.deleted_at IS NULL
      ORDER BY starts_at, events.event_id, students.name COLLATE NOCASE, students.user_id
    `).all(user.id);

    const shifts = new Map();
    for (const { student_name, ...shift } of rows) {
      if (!shifts.has(shift.event_id)) {
        shifts.set(shift.event_id, { ...shift, studentNames: [] });
      }
      if (student_name !== null) {
        shifts.get(shift.event_id).studentNames.push(student_name);
      }
    }

    const notice = url.searchParams.get("notice");
    return sendPage(res, myPostedShiftsPage([...shifts.values()], session.postToken, notice));
  }

  const editShift = /^\/charity\/shifts\/([1-9]\d*)\/edit$/.exec(pathname);
  const deleteShift = /^\/charity\/shifts\/([1-9]\d*)\/delete$/.exec(pathname);
  const editingOrPosting = (pathname === "/charity/post" || editShift)
    && (req.method === "GET" || req.method === "POST");
  const deletingShift = deleteShift && req.method === "POST";

  if (editingOrPosting || deletingShift) {
    if (user.role !== "charity") {
      return sendPage(res, layout("Access denied", `
        <h1>Charity account required</h1>
        <p>Only charity accounts can post or manage volunteer shifts.</p>
        <a href="/events.html">Back to Event Board</a>`), 403);
    }

    const { postToken } = session;
    const eventId = Number((editShift || deleteShift)?.[1]);
    let shift;
    if (editShift || deleteShift) {
      if (Number.isSafeInteger(eventId)) {
        shift = db.prepare(`
          SELECT title, description, location, starts_at, ends_at, capacity
          FROM events WHERE event_id = ? AND created_by = ? AND deleted_at IS NULL
        `).get(eventId, user.id);
      }

      if (!shift) {
        return sendPage(res, layout("Shift not found", `
          <h1>Shift not found</h1>
          <a href="/charity/shifts">Back to My Posted Shifts</a>`), 404);
      }
    }

    const savedFields = shift ? {
      ...shift,
      starts_at: localDateTimeField(new Date(shift.starts_at)),
      ends_at: localDateTimeField(new Date(shift.ends_at))
    } : {};
    const editId = editShift ? eventId : null;
    if (req.method === "GET") return sendPage(res, charityShiftForm(postToken, savedFields, "", editId));

    const form = await readForm(req, 32 * 1024);
    if (!form || form.get("post_token") !== postToken) {
      return sendPage(res, layout("Request could not be saved", `
        <h1>${form ? "Reload the form and try again." : "The form is too large."}</h1>
        <a href="/charity/shifts">Back to My Posted Shifts</a>`), form ? 403 : 413);
    }

    if (deletingShift) {
      db.prepare(`
        UPDATE events SET deleted_at = ?
        WHERE event_id = ? AND created_by = ? AND deleted_at IS NULL
      `).run(new Date().toISOString(), eventId, user.id);
      return redirect(res, "/charity/shifts?notice=deleted");
    }

    const fields = Object.fromEntries(
      ["title", "description", "location", "starts_at", "ends_at", "capacity"]
        .map((name) => [name, form.get(name)?.trim() ?? ""])
    );
    const invalid = (message) => sendPage(res, charityShiftForm(postToken, fields, message, editId), 400);

    if (!fields.title || fields.title.length > 100) return invalid("Enter a title up to 100 characters.");
    if (!fields.description || fields.description.length > 2000) {
      return invalid("Enter a description up to 2,000 characters.");
    }
    if (!fields.location || fields.location.length > 150) return invalid("Enter a location up to 150 characters.");

    const startUnchanged = shift && fields.starts_at === savedFields.starts_at;
    const endUnchanged = shift && fields.ends_at === savedFields.ends_at;
    const startsAt = startUnchanged ? new Date(shift.starts_at) : parseEventTime(fields.starts_at);
    const endsAt = endUnchanged ? new Date(shift.ends_at) : parseEventTime(fields.ends_at);
    if (!startsAt || !endsAt) return invalid("Enter a valid start and end date and time.");
    if (!startUnchanged && startsAt.getTime() <= Date.now()) {
      return invalid("Choose a start time in the future.");
    }
    if (endsAt <= startsAt) return invalid("Choose an end time after the start time.");

    const capacity = Number(fields.capacity);
    if (!/^\d+$/.test(fields.capacity) || !Number.isSafeInteger(capacity) || capacity < 1) {
      return invalid("Enter a positive whole number of volunteer places.");
    }

    const shiftValues = [
      fields.title, fields.description, fields.location, startsAt.toISOString(),
      endsAt.toISOString(), capacity
    ];

    if (editShift) {
      const updated = db.prepare(`
        UPDATE events SET title = ?, description = ?, location = ?, starts_at = ?, ends_at = ?, capacity = ?
        WHERE event_id = ? AND created_by = ? AND deleted_at IS NULL
          AND ? >= (SELECT COUNT(*) FROM registrations WHERE event_id = events.event_id)
      `).run(...shiftValues, eventId, user.id, capacity);
      if (updated.changes === 0) {
        const exists = db.prepare(`
          SELECT 1 FROM events WHERE event_id = ? AND created_by = ? AND deleted_at IS NULL
        `).get(eventId, user.id);
        if (!exists) return redirect(res, "/charity/shifts");
        return invalid("Volunteer places cannot be fewer than the current registrations.");
      }
      return redirect(res, "/charity/shifts?notice=updated");
    }

    db.prepare(`
      INSERT INTO events (title, description, location, starts_at, ends_at, capacity, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(...shiftValues, user.id);

    return redirect(res, "/events.html?posted=1");
  }

  if (shiftPath) {
    const eventId = Number(shiftPath[1]);
    const registering = req.method === "POST" && shiftPath[2];
    const viewing = req.method === "GET" && !shiftPath[2];

    if (Number.isSafeInteger(eventId) && (registering || viewing)) {
      if (registering) {
        if (user.role !== "student") {
          return shiftJson
            ? sendJson(res, { message: "A student account is required." }, 403)
            : sendPage(res, layout("Access denied", "<h1>Student account required</h1>"), 403);
        }
        const form = await readForm(req, 4096);
        if (!form || sessions.get(token) !== session || session.expiresAt <= Date.now() ||
            form.get("post_token") !== session.postToken) {
          const message = "Reload the page and try again.";
          return shiftJson
            ? sendJson(res, { message }, 403)
            : sendPage(res, layout("Registration failed", "<h1>Reload the page and try again.</h1>"), 403);
        }

        db.prepare(`
          INSERT INTO registrations (user_id, event_id)
          SELECT ?, event_id FROM events
          WHERE event_id = ? AND deleted_at IS NULL AND starts_at > ? AND capacity >
            (SELECT COUNT(*) FROM registrations WHERE event_id = events.event_id)
          ON CONFLICT (user_id, event_id) DO NOTHING
        `).run(user.id, eventId, new Date().toISOString());

        if (!shiftJson) return redirect(res, `/shifts/${eventId}`);
      }

      const event = getShift(eventId, user.id);
      if (shiftJson && !event) return sendJson(res, { message: "This shift is no longer available." }, 404);
      if (event) {
        return shiftJson
          ? sendJson(res, shiftDetails(event, user.role))
          : sendPage(res, shiftPage(event, user.role, session.postToken));
      }
    }
  }

  sendPage(res, layout("Page not found", '<h1>Page not found</h1><a href="/events.html">Back to Event Board</a>'), 404);
}

const server = http.createServer((req, res) => {
  res.setHeader("Cache-Control", "no-store");
  handleRequest(req, res).catch((error) => {
    console.error(error);
    sendPage(res, layout("Error", "<h1>Something went wrong.</h1>"), 500);
  });
});

server.listen(port, host, () => console.log(`Open ${baseUrl} in Brave.`));
