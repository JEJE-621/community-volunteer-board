const bcrypt = require("bcryptjs");
const { randomUUID } = require("node:crypto");
const db = require("./db");

const charityEmail = "charity@example.com";

db.prepare(`
  INSERT INTO users (name, email, password_hash, role)
  VALUES (?, ?, ?, 'charity')
  ON CONFLICT(email) DO NOTHING
`).run("Riverside Community Group", charityEmail, bcrypt.hashSync(randomUUID(), 12));

const charity = db.prepare(
  "SELECT user_id FROM users WHERE email = ? AND role = 'charity'"
).get(charityEmail);

const title = "Community Park Clean-up";
const startsAt = "2026-12-05T09:00:00";

db.prepare(`
  INSERT INTO events (title, description, location, starts_at, ends_at, capacity, created_by)
  SELECT ?, ?, ?, ?, ?, ?, ?
  WHERE NOT EXISTS (
    SELECT 1 FROM events WHERE title = ? AND starts_at = ? AND created_by = ?
  )
`).run(
  title,
  "Help collect litter and tidy the park with other volunteers.",
  "Riverside Park",
  startsAt,
  "2026-12-05T11:00:00",
  15,
  charity.user_id,
  title,
  startsAt,
  charity.user_id
);

console.table(db.prepare("SELECT event_id, title, location, capacity FROM events").all());