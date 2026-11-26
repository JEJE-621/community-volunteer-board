const bcrypt = require("bcryptjs");
const db = require("./db");

const password = process.argv[2];

if (!password) {
  console.error("Usage: node seed.js <test-password>");
  process.exit(1);
}

const passwordHash = bcrypt.hashSync(password, 12);

db.prepare(`
  INSERT INTO users (name, email, password_hash, role)
  VALUES (?, ?, ?, ?)
  ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash
`).run("Test Student", "student@example.com", passwordHash, "student");

console.log("Test student account is ready: student@example.com");