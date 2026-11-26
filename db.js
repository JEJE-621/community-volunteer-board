const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { randomBytes, scryptSync, timingSafeEqual } = require("node:crypto");

const db = new DatabaseSync(path.join(__dirname, "volunteer.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    user_id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('student', 'charity'))
  );

  CREATE TABLE IF NOT EXISTS events (
    event_id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    location TEXT NOT NULL,
    starts_at TEXT NOT NULL,
    ends_at TEXT NOT NULL,
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    created_by INTEGER NOT NULL REFERENCES users(user_id),
    deleted_at TEXT
  );

  CREATE TABLE IF NOT EXISTS registrations (
    registration_id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    event_id INTEGER NOT NULL REFERENCES events(event_id),
    registered_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, event_id)
  );
`);

// Keep IDs stable for old shift links, including after a shift is deleted.
if (!db.prepare("PRAGMA table_info(events)").all().some((column) => column.name === "deleted_at")) {
  db.exec("ALTER TABLE events ADD COLUMN deleted_at TEXT");
}

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}

function verifyPassword(password, savedHash) {
  const [salt, hash] = savedHash.split(":");
  const expected = Buffer.from(hash ?? "", "hex");
  return expected.length === 32 &&
    timingSafeEqual(scryptSync(password, salt, 32), expected);
}

function addDemoAccount(name, email, password, role) {
  const existing = db.prepare("SELECT user_id FROM users WHERE email = ?").get(email);

  if (existing) return existing.user_id;

  const result = db.prepare(`
    INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)
  `).run(name, email, hashPassword(password), role);

  return result.lastInsertRowid;
}

addDemoAccount("Test Student", "student@example.com", "VolunteerDemo123!", "student");
const charityId = addDemoAccount(
  "Riverside Community Group",
  "charity-demo@example.com",
  "VolunteerDemo123!",
  "charity"
);

if (!db.prepare("SELECT 1 FROM events LIMIT 1").get()) {
  const start = new Date();
  start.setDate(start.getDate() + 7);
  start.setHours(9, 0, 0, 0);
  const end = new Date(start);
  end.setHours(11);

  db.prepare(`
    INSERT INTO events (title, description, location, starts_at, ends_at, capacity, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    "Community Park Clean-up",
    "Help collect litter and tidy Riverside Park with other volunteers.",
    "Riverside Park",
    start.toISOString(),
    end.toISOString(),
    15,
    charityId
  );
}

module.exports = { db, verifyPassword, hashPassword };
