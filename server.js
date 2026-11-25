const http = require("node:http");
const { randomBytes } = require("node:crypto");
const { db, verifyPassword } = require("./db");
const { layout, loginPage, eventBoard, shiftPage } = require("./pages");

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

async function handleRequest(req, res) {
  const pathname = new URL(req.url, baseUrl).pathname;
  const token = req.headers.cookie?.match(/(?:^|;\s*)volunteer_session=([\da-f]+)(?:;|$)/)?.[1];
  const session = sessions.get(token);
  const user = session?.expiresAt > Date.now() ? session.user : null;

  if (session && !user) sessions.delete(token);

  if (req.method === "GET" && (pathname === "/" || pathname === "/index.html")) {
    return user ? redirect(res, "/events.html") : sendPage(res, loginPage());
  }

  if (req.method === "POST" && pathname === "/login") {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size <= 4096) chunks.push(chunk);
    }
    if (size > 4096) return sendPage(res, loginPage("The form is too large."), 413);

    const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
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
    sessions.set(newToken, {
      user: { id: account.user_id, role: account.role },
      expiresAt: Date.now() + sessionSeconds * 1000
    });
    res.setHeader("Set-Cookie", sessionCookie(newToken, sessionSeconds));
    return redirect(res, "/events.html");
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
    return sendPage(res, eventBoard(events));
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
