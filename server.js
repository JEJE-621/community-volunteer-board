const http = require("node:http");
const { randomBytes } = require("node:crypto");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { db, verifyPassword, hashPassword, transaction } = require("./db");
const {
  layout, loginPage, registerPage, eventBoard, shiftPage, shiftSchedule, charityShiftForm,
  myRegistrationsPage, myPostedShiftsPage, profilePage, alertsPage, eventCategories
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
      EXISTS (SELECT 1 FROM registrations WHERE event_id = events.event_id AND user_id = ?) AS is_registered,
      EXISTS (SELECT 1 FROM waitlist WHERE event_id = events.event_id AND user_id = ?) AS is_waitlisted
    FROM events WHERE event_id = ? AND deleted_at IS NULL
  `).get(userId, userId, eventId);
}

function shiftDetails(event, role) {
  const spots = Math.max(0, event.capacity - event.registration_count);
  const closed = event.starts_at <= new Date().toISOString();
  const registered = Boolean(event.is_registered);
  let message = "";
  let action = "";
  if (registered) message = "You’re registered for this shift.";
  else if (closed) message = "Registration is closed.";
  else if (role !== "student") message = spots ? "Students can register for this shift." : "This shift is full.";
  else if (spots > 0) {
    action = "register";
    if (event.is_waitlisted) message = "A spot is available. Register to claim it.";
  }
  else if (event.is_waitlisted) {
    action = "leave-waitlist";
    message = "You’re on the waitlist. Check Alerts when a place opens.";
  } else {
    action = "waitlist";
    message = "This shift is full.";
  }

  return {
    title: event.title, description: event.description, location: event.location, category: event.category,
    schedule: shiftSchedule(event), spots, capacity: event.capacity, closed, action, message
  };
}

function alertShiftParticipants(eventId, message) {
  db.prepare(`
    INSERT INTO alerts (user_id, event_id, message)
    SELECT user_id, ?, ? FROM (
      SELECT user_id FROM registrations WHERE event_id = ?
      UNION
      SELECT user_id FROM waitlist WHERE event_id = ?
    )
  `).run(eventId, message, eventId, eventId);
}

function alertWaitlist(eventId, now) {
  db.prepare(`
    INSERT INTO alerts (user_id, event_id, message)
    SELECT waitlist.user_id, events.event_id,
      'A spot is available for ' || events.title || '. Open the shift to register.'
    FROM waitlist JOIN events USING (event_id)
    WHERE event_id = ? AND events.deleted_at IS NULL AND events.starts_at > ?
      AND events.capacity > (SELECT COUNT(*) FROM registrations WHERE event_id = events.event_id)
  `).run(eventId, now);
}

function eventSearchWords(value) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("en-AU")
    .match(/[\p{L}\p{N}]+/gu) ?? [];
}

function getProfileActivity(userId, role) {
  const now = new Date().toISOString();
  if (role === "charity") {
    return db.prepare(`
      SELECT COUNT(*) FILTER (WHERE starts_at > :now) AS upcoming,
        COUNT(*) FILTER (WHERE ends_at <= :now) AS completed,
        (SELECT COUNT(*) FROM registrations JOIN events USING (event_id)
         WHERE events.created_by = :userId AND events.deleted_at IS NULL
           AND events.starts_at > :now) AS upcoming_registrations
      FROM events WHERE created_by = :userId AND deleted_at IS NULL
    `).get({ now, userId });
  }

  const totals = db.prepare(`
    SELECT COUNT(*) AS attended, COALESCE(SUM(credited_minutes), 0) AS credited_minutes
    FROM registrations WHERE user_id = ? AND attendance = 'attended'
  `).get(userId);
  const nextShift = db.prepare(`
    SELECT events.event_id, title, location, starts_at, ends_at
    FROM registrations JOIN events USING (event_id)
    WHERE registrations.user_id = ? AND events.deleted_at IS NULL AND starts_at > ?
    ORDER BY starts_at, events.event_id LIMIT 1
  `).get(userId, now);
  return { ...totals, nextShift };
}

function getUnreadAlertCount(user) {
  if (user.role !== "student") return 0;
  return db.prepare("SELECT COUNT(*) AS unread FROM alerts WHERE user_id = ? AND read_at IS NULL")
    .get(user.id).unread;
}

async function handleRequest(req, res) {
  const url = new URL(req.url, baseUrl);
  const pathname = url.pathname;
  const shiftPath = /^\/shifts\/([1-9]\d*)(?:\/(register|waitlist|leave-waitlist))?$/.exec(pathname);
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
    const renderProfile = (options, status) => sendPage(
      res, profilePage(account, postToken, getProfileActivity(user.id, account.role),
        { ...options, unreadAlerts: getUnreadAlertCount(user) }), status
    );
    if (req.method === "GET") {
      return renderProfile({ saved: url.searchParams.get("saved") === "1" });
    }

    const form = await readForm(req, 4096);
    if (!form) return renderProfile({ error: "The form is too large." }, 413);
    if (form.get("post_token") !== postToken) {
      return renderProfile({ error: "Reload Profile and try again." }, 403);
    }

    const name = form.get("name")?.trim() ?? "";
    if (!name || name.length > 100) {
      return renderProfile({ name, error: "Enter a name up to 100 characters." }, 400);
    }

    db.prepare("UPDATE users SET name = ? WHERE user_id = ?").run(name, user.id);
    for (const activeSession of sessions.values()) {
      if (activeSession.user.id === user.id) activeSession.user.name = name;
    }
    return redirect(res, "/profile?saved=1");
  }

  if (user.role === "student" && pathname === "/alerts" && req.method === "GET") {
    const alerts = db.prepare(`
      SELECT alerts.*, events.deleted_at FROM alerts JOIN events USING (event_id)
      WHERE alerts.user_id = ? ORDER BY alert_id DESC LIMIT 50
    `).all(user.id);
    return sendPage(res, alertsPage(alerts, session.postToken, getUnreadAlertCount(user)));
  }

  if (user.role === "student" && pathname === "/alerts/read" && req.method === "POST") {
    const form = await readForm(req, 4096);
    if (form?.get("post_token") !== session.postToken) {
      return sendPage(res, layout("Access denied", "<h1>Reload Alerts and try again.</h1>"), 403);
    }
    db.prepare("UPDATE alerts SET read_at = CURRENT_TIMESTAMP WHERE user_id = ? AND read_at IS NULL").run(user.id);
    return redirect(res, "/alerts");
  }

  if (user.role === "student" && pathname === "/alerts/open" && req.method === "POST") {
    const form = await readForm(req, 4096);
    if (form?.get("post_token") !== session.postToken) {
      return sendPage(res, layout("Access denied", "<h1>Reload Alerts and try again.</h1>"), 403);
    }
    const alertId = Number(form.get("alert_id"));
    if (!Number.isSafeInteger(alertId) || alertId < 1) return redirect(res, "/alerts");

    const alert = db.prepare(`
      UPDATE alerts SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
      WHERE alert_id = ? AND user_id = ?
      RETURNING event_id
    `).get(alertId, user.id);
    if (!alert || !getShift(alert.event_id, user.id)) return redirect(res, "/alerts");
    return redirect(res, `/shifts/${alert.event_id}?from=alerts`);
  }

  if (req.method === "GET" && pathname === "/events.html") {
    const query = (url.searchParams.get("q") ?? "").slice(0, 100).trim();
    const terms = eventSearchWords(query);
    const availableOnly = url.searchParams.get("available") === "1";
    const requestedCategory = url.searchParams.get("category");
    const category = eventCategories.includes(requestedCategory) ? requestedCategory : "";
    const events = db.prepare(`
      SELECT event_id, title, description, location, category, starts_at, ends_at,
        MAX(0, capacity - (SELECT COUNT(*) FROM registrations WHERE event_id = events.event_id)) AS spots_left
      FROM events WHERE deleted_at IS NULL AND starts_at > ? ORDER BY starts_at
    `).all(new Date().toISOString()).filter((event) => {
      if ((availableOnly && event.spots_left === 0) || (category && event.category !== category)) return false;
      if (!query) return true;
      if (!terms.length) return false;
      const searchable = eventSearchWords([event.title, event.location, event.category, event.description].join(" ")).join(" ");
      return terms.every((term) => searchable.includes(term));
    });

    const posted = user.role === "charity" && url.searchParams.get("posted") === "1";
    return sendPage(res, eventBoard(events, user, posted, {
      query, availableOnly, category, postToken: session.postToken, unreadAlerts: getUnreadAlertCount(user)
    }));
  }

  if (pathname === "/registrations" && req.method === "GET") {
    if (user.role !== "student") {
      return sendPage(res, layout("Access denied", `
        <h1>Student account required</h1>
        <a href="/events.html">Back to Event Board</a>`), 403);
    }

    const now = new Date().toISOString();
    const bookings = db.prepare(`
      SELECT events.event_id, title, description, location, category, starts_at, ends_at,
        attendance, credited_minutes, deleted_at
      FROM registrations
      JOIN events ON events.event_id = registrations.event_id
      WHERE registrations.user_id = ? AND (events.deleted_at IS NULL OR attendance IS NOT NULL)
      ORDER BY starts_at <= ?, starts_at, events.event_id
    `).all(user.id, now);

    const waiting = db.prepare(`
      SELECT events.* FROM waitlist JOIN events USING (event_id)
      WHERE waitlist.user_id = ? AND events.deleted_at IS NULL AND events.starts_at > ?
      ORDER BY events.starts_at, events.event_id
    `).all(user.id, now);

    return sendPage(res, myRegistrationsPage(bookings, now, session.postToken, waiting, getUnreadAlertCount(user)));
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

    const result = transaction(() => {
      const now = new Date().toISOString();
      const shift = getShift(Number(eventId), user.id);
      const removed = db.prepare(`
        DELETE FROM registrations
        WHERE user_id = ? AND event_id IN (
          SELECT event_id FROM events WHERE event_id = ? AND deleted_at IS NULL AND starts_at > ?
        )
      `).run(user.id, Number(eventId), now);

      if (removed.changes && shift?.registration_count >= shift?.capacity) alertWaitlist(Number(eventId), now);
      return removed;
    });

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
      SELECT events.event_id, title, description, location, category, starts_at, ends_at, capacity,
        (SELECT COUNT(*) FROM waitlist WHERE waitlist.event_id = events.event_id) AS waitlist_count,
        registrations.registration_id, registrations.attendance, students.name AS student_name
      FROM events
      LEFT JOIN registrations ON registrations.event_id = events.event_id
      LEFT JOIN users AS students ON students.user_id = registrations.user_id
      WHERE events.created_by = ? AND events.deleted_at IS NULL
      ORDER BY starts_at, events.event_id, students.name COLLATE NOCASE, students.user_id
    `).all(user.id);

    const shifts = new Map();
    for (const { student_name, registration_id, attendance, ...shift } of rows) {
      if (!shifts.has(shift.event_id)) {
        shifts.set(shift.event_id, { ...shift, students: [] });
      }
      if (student_name !== null) {
        shifts.get(shift.event_id).students.push({ name: student_name, registration_id, attendance });
      }
    }

    const notice = url.searchParams.get("notice");
    const expandedShift = notice === "attendance" ? Number(url.searchParams.get("shift")) : null;
    return sendPage(res, myPostedShiftsPage([...shifts.values()], session.postToken, notice, expandedShift));
  }

  const attendancePath = /^\/charity\/attendance\/([1-9]\d*)$/.exec(pathname);
  if (attendancePath && req.method === "POST") {
    const form = await readForm(req, 4096);
    if (user.role !== "charity" || form?.get("post_token") !== session.postToken) {
      return sendPage(res, layout("Access denied", "<h1>You cannot mark this attendance.</h1>"), 403);
    }

    const attendance = form.get("attendance");
    const registrationId = Number(attendancePath[1]);
    if (!["attended", "absent"].includes(attendance) || !Number.isSafeInteger(registrationId)) {
      return sendPage(res, layout("Invalid attendance", "<h1>Choose Attended or Absent.</h1>"), 400);
    }

    const saved = db.prepare(`
      UPDATE registrations
      SET attendance = ?,
          credited_minutes = CASE
            WHEN ? = 'absent' THEN 0
            WHEN attendance = 'attended' THEN credited_minutes
            ELSE MAX(0, (unixepoch(events.ends_at) - unixepoch(events.starts_at)) / 60)
          END
      FROM events
      WHERE registrations.event_id = events.event_id AND registrations.registration_id = ?
        AND events.created_by = ? AND events.deleted_at IS NULL AND events.ends_at <= ?
      RETURNING event_id
    `).get(attendance, attendance, registrationId, user.id, new Date().toISOString());

    if (!saved) {
      return sendPage(res, layout("Attendance unavailable", "<h1>Attendance is unavailable for this booking.</h1>"), 404);
    }
    return redirect(res, `/charity/shifts?notice=attendance&shift=${saved.event_id}#attendance-${registrationId}`);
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
          SELECT title, description, location, category, starts_at, ends_at, capacity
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
      transaction(() => {
        const now = new Date().toISOString();
        const removed = db.prepare(`
          UPDATE events SET deleted_at = ?
          WHERE event_id = ? AND created_by = ? AND deleted_at IS NULL
        `).run(now, eventId, user.id);
        if (removed.changes && shift.ends_at > now) {
          alertShiftParticipants(eventId, shift.title + " was cancelled.");
        }
        db.prepare("DELETE FROM waitlist WHERE event_id = ?").run(eventId);
      });
      return redirect(res, "/charity/shifts?notice=deleted");
    }

    const fields = Object.fromEntries(
      ["title", "description", "location", "starts_at", "ends_at", "capacity", "category"]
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
    if (!eventCategories.includes(fields.category)) return invalid("Choose an event category.");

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
      endsAt.toISOString(), capacity, fields.category
    ];

    if (editShift) {
      const updated = transaction(() => {
        const previous = getShift(eventId, user.id);
        const result = db.prepare(`
          UPDATE events SET title = ?, description = ?, location = ?, starts_at = ?, ends_at = ?, capacity = ?, category = ?
          WHERE event_id = ? AND created_by = ? AND deleted_at IS NULL
            AND ? >= (SELECT COUNT(*) FROM registrations WHERE event_id = events.event_id)
        `).run(...shiftValues, eventId, user.id, capacity);
        if (!result.changes) return result;

        const now = new Date().toISOString();
        if (previous.ends_at > now && (previous.location !== fields.location ||
            previous.starts_at !== startsAt.toISOString() || previous.ends_at !== endsAt.toISOString())) {
          alertShiftParticipants(eventId, fields.title + " was updated. New schedule: " +
            shiftSchedule({ starts_at: startsAt, ends_at: endsAt }) + " · " + fields.location + ".");
        }
        if (capacity > previous.capacity && previous.registration_count >= previous.capacity) alertWaitlist(eventId, now);
        return result;
      });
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
      INSERT INTO events (title, description, location, starts_at, ends_at, capacity, category, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(...shiftValues, user.id);

    return redirect(res, "/events.html?posted=1");
  }

  if (shiftPath) {
    const eventId = Number(shiftPath[1]);
    const registering = req.method === "POST" && shiftPath[2];
    const viewing = req.method === "GET" && !shiftPath[2];

    if (Number.isSafeInteger(eventId) && (registering || viewing)) {
      const fromAlerts = user.role === "student" && url.searchParams.get("from") === "alerts";
      const originQuery = fromAlerts ? "?from=alerts" : "";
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

        const action = shiftPath[2];
        transaction(() => {
          const now = new Date().toISOString();
          if (action === "leave-waitlist") {
            db.prepare("DELETE FROM waitlist WHERE event_id = ? AND user_id = ?").run(eventId, user.id);
          } else if (action === "waitlist") {
            db.prepare(`
              INSERT INTO waitlist (event_id, user_id)
              SELECT event_id, ? FROM events
              WHERE event_id = ? AND deleted_at IS NULL AND starts_at > ?
                AND capacity <= (SELECT COUNT(*) FROM registrations WHERE event_id = events.event_id)
                AND NOT EXISTS (SELECT 1 FROM registrations WHERE event_id = events.event_id AND user_id = ?)
              ON CONFLICT (event_id, user_id) DO NOTHING
            `).run(user.id, eventId, now, user.id);
          } else {
            const booked = db.prepare(`
              INSERT INTO registrations (user_id, event_id)
              SELECT ?, event_id FROM events
              WHERE event_id = ? AND deleted_at IS NULL AND starts_at > ? AND capacity >
                (SELECT COUNT(*) FROM registrations WHERE event_id = events.event_id)
              ON CONFLICT (user_id, event_id) DO NOTHING
            `).run(user.id, eventId, now);
            if (booked.changes) {
              db.prepare("DELETE FROM waitlist WHERE event_id = ? AND user_id = ?").run(eventId, user.id);
            }
          }
        });

        if (!shiftJson) return redirect(res, form.get("return_to") === "registrations" && action === "leave-waitlist"
          ? "/registrations" : `/shifts/${eventId}${originQuery}`);
      }

      const event = getShift(eventId, user.id);
      if (shiftJson && !event) return sendJson(res, { message: "This shift is no longer available." }, 404);
      if (event) {
        return shiftJson
          ? sendJson(res, shiftDetails(event, user.role))
          : sendPage(res, shiftPage(event, user.role, session.postToken, shiftDetails(event, user.role),
            fromAlerts, getUnreadAlertCount(user)));
      }
      if (fromAlerts) return redirect(res, "/alerts");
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
