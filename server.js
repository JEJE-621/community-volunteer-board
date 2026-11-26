const http = require("node:http");
const { randomBytes } = require("node:crypto");
const { db, verifyPassword, hashPassword } = require("./db");
const {layout, loginPage, eventBoard, shiftPage, charityPostPage, registerPage
} = require("./pages");

const host = "127.0.0.1";
const port = 3001;
const baseUrl = `http://${host}:${port}`;
const sessionSeconds = 60 * 60;
const sessions = new Map();

function redirect(res, location) {
  res.writeHead(303, { Location: location });
  res.end();
}

function sendPage(res, page, status = 200) {
  res.writeHead(status, { "Content-Type": "text/html; charset=utf-8" });
  res.end(page);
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

function homePage(user) {
  return user.role === "charity" ? "/charity/post" : "/events.html";
}

function parseEventTime(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  // Compare the entered wall time against the parsed value to catch rolled-over dates.
  const localTime = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localTime.toISOString().slice(0, 16) === value ? date : null;
}

async function handleRequest(req, res) {
  const pathname = new URL(req.url, baseUrl).pathname;
  const token = req.headers.cookie?.match(/(?:^|;\s*)volunteer_session=([\da-f]+)(?:;|$)/)?.[1];
  const session = sessions.get(token);
  const user = session?.expiresAt > Date.now() ? session.user : null;

  if (session && !user) sessions.delete(token);

    if (req.method === "GET" && (pathname === "/" || pathname === "/index.html")) {
      if (user) return redirect(res, homePage(user));

      const registered = new URL(req.url, baseUrl).searchParams.get("registered") === "1";

      return sendPage(
        res,
        loginPage(registered ? "Account created. You can now sign in." : "")
      );
  }

  if (req.method === "POST" && pathname === "/login") {
    const form = await readForm(req, 4096);
    if (!form) return sendPage(res, loginPage("The form is too large."), 413);

    const email = form.get("email")?.trim();
    const password = form.get("password") ?? "";
    const account = email && db.prepare(`
      SELECT user_id, role, password_hash FROM users WHERE email = ?
    `).get(email);

    if (!account || !verifyPassword(password, account.password_hash)) {
      return sendPage(res, loginPage("Incorrect email or password."), 401);
    }

    if (token) sessions.delete(token);
    const newToken = randomBytes(32).toString("hex");
    const accountUser = { id: account.user_id, role: account.role };
    sessions.set(newToken, {
      user: accountUser,
      postToken: randomBytes(32).toString("hex"),
      expiresAt: Date.now() + sessionSeconds * 1000
    });
    res.setHeader("Set-Cookie", sessionCookie(newToken, sessionSeconds));
    return redirect(res, homePage(accountUser));
  }

    if (pathname === "/register" && (req.method === "GET" || req.method === "POST")) {
    if (user) return redirect(res, homePage(user));
    if (req.method === "GET") return sendPage(res, registerPage());

    const form = await readForm(req, 8192);
    if (!form) {
      return sendPage(res, registerPage("The form is too large."), 413);
    }

    const name = form.get("name")?.trim() ?? "";
    const email = form.get("email")?.trim().toLowerCase() ?? "";
    const password = form.get("password") ?? "";
    const role = form.get("role");

    if (!name || name.length > 100) {
      return sendPage(res, registerPage("Enter a name up to 100 characters."), 400);
    }

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return sendPage(res, registerPage("Enter a valid email address."), 400);
    }

    if (password.length < 8 || password.length > 128) {
      return sendPage(res, registerPage("Use a password between 8 and 128 characters."), 400);
    }

    if (role !== "student" && role !== "charity") {
      return sendPage(res, registerPage("Choose Student or Charity worker."), 400);
    }

    const result = db.prepare(`
      INSERT INTO users (name, email, password_hash, role)
      VALUES (?, ?, ?, ?)
      ON CONFLICT (email) DO NOTHING
    `).run(name, email, hashPassword(password), role);

    if (result.changes === 0) {
      return sendPage(res, registerPage("An account already uses that email."), 409);
    }

    return redirect(res, "/?registered=1");
  }

  if (!user) return redirect(res, "/");

  if (req.method === "POST" && pathname === "/logout") {
    sessions.delete(token);
    res.setHeader("Set-Cookie", sessionCookie("", 0));
    return redirect(res, "/");
  }

  if (req.method === "GET" && pathname === "/events.html") {
    const events = db.prepare(`
      SELECT event_id, title, description, location, starts_at, ends_at
      FROM events WHERE starts_at > ? ORDER BY starts_at
    `).all(new Date().toISOString());
    const canPost = user.role === "charity";
    const posted = canPost && new URL(req.url, baseUrl).searchParams.get("posted") === "1";
    return sendPage(res, eventBoard(events, canPost, posted));
  }

  if (pathname === "/charity/post" && (req.method === "GET" || req.method === "POST")) {
    if (user.role !== "charity") {
      return sendPage(res, layout("Access denied", `
        <h1>Charity account required</h1>
        <p>Only charity accounts can post volunteer shifts.</p>
        <a href="/events.html">Back to Event Board</a>`), 403);
    }

    const { postToken } = session;
    if (req.method === "GET") return sendPage(res, charityPostPage(postToken));

    const form = await readForm(req, 32 * 1024);
    if (!form) return sendPage(res, charityPostPage(postToken, {}, "The form is too large."), 413);
    if (form.get("post_token") !== postToken) {
      return sendPage(res, charityPostPage(postToken, {}, "Reload the form and try again."), 403);
    }

    const fields = Object.fromEntries(
      ["title", "description", "location", "starts_at", "ends_at", "capacity"]
        .map((name) => [name, form.get(name)?.trim() ?? ""])
    );
    const invalid = (message) => sendPage(res, charityPostPage(postToken, fields, message), 400);

    if (!fields.title || fields.title.length > 100) return invalid("Enter a title up to 100 characters.");
    if (!fields.description || fields.description.length > 2000) {
      return invalid("Enter a description up to 2,000 characters.");
    }
    if (!fields.location || fields.location.length > 150) return invalid("Enter a location up to 150 characters.");

    const startsAt = parseEventTime(fields.starts_at);
    const endsAt = parseEventTime(fields.ends_at);
    if (!startsAt || !endsAt) return invalid("Enter a valid start and end date and time.");
    if (startsAt.getTime() <= Date.now()) return invalid("Choose a start time in the future.");
    if (endsAt <= startsAt) return invalid("Choose an end time after the start time.");

    const capacity = Number(fields.capacity);
    if (!/^\d+$/.test(fields.capacity) || !Number.isSafeInteger(capacity) || capacity < 1) {
      return invalid("Enter a positive whole number of volunteer places.");
    }

    db.prepare(`
      INSERT INTO events (title, description, location, starts_at, ends_at, capacity, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      fields.title, fields.description, fields.location, startsAt.toISOString(),
      endsAt.toISOString(), capacity, user.id
    );

    return redirect(res, "/events.html?posted=1");
  }

  const shiftPath = /^\/shifts\/([1-9]\d*)(\/register)?$/.exec(pathname);

  if (shiftPath) {
    const eventId = Number(shiftPath[1]);

    if (Number.isSafeInteger(eventId) && req.method === "GET" && !shiftPath[2]) {
      const event = db.prepare(`
        SELECT events.*,
          (SELECT COUNT(*) FROM registrations WHERE event_id = events.event_id) AS registration_count,
          EXISTS (SELECT 1 FROM registrations WHERE event_id = events.event_id AND user_id = ?) AS is_registered
        FROM events WHERE event_id = ?
      `).get(user.id, eventId);

      if (event) return sendPage(res, shiftPage(event, user.role === "student"));
    }

    if (Number.isSafeInteger(eventId) && req.method === "POST" && shiftPath[2] && user.role === "student") {
      db.prepare(`
        INSERT INTO registrations (user_id, event_id)
        SELECT ?, event_id FROM events
        WHERE event_id = ? AND starts_at > ? AND capacity >
          (SELECT COUNT(*) FROM registrations WHERE event_id = events.event_id)
        ON CONFLICT (user_id, event_id) DO NOTHING
      `).run(user.id, eventId, new Date().toISOString());

      return redirect(res, `/shifts/${eventId}`);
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
