const { db, transaction } = require("./db");

const sampleEvents = [
  {
    title: "Pantry Donation Sorting",
    description: "Sort incoming donations and check expiry dates before restocking the pantry.",
    location: "Community Food Hub",
    category: "Food Relief",
    demoAlert: "Demo: Try the one-spot shift, Pantry Donation Sorting.",
    daysAhead: 2, hour: 10, durationHours: 1, capacity: 1
  },
  {
    title: "Library Reading Kit Prep",
    description: "Pack books and activity sheets into reading kits for local families.",
    location: "Westside Community Library",
    category: "Education",
    demoAlert: "Demo: Check the schedule for Library Reading Kit Prep.",
    daysAhead: 4, hour: 14, durationHours: 1, capacity: 2
  },
  {
    title: "Seedling Potting",
    description: "Move young seedlings into pots and label them for the community garden.",
    location: "Riverside Community Garden",
    category: "Environment",
    demoAlert: "Demo: Check the meeting location for Seedling Potting.",
    daysAhead: 6, hour: 9, durationHours: 2, capacity: 3
  },
  {
    title: "Food Relief Packing",
    description: "Sort donated pantry items and pack grocery boxes for local households.",
    location: "Community Food Hub",
    category: "Food Relief",
    daysAhead: 3, hour: 10, durationHours: 2, capacity: 12
  },
  {
    title: "Community Garden Working Bee",
    description: "Help water seedlings, weed garden beds, and prepare plots for planting.",
    location: "Riverside Community Garden",
    category: "Environment",
    daysAhead: 5, hour: 9, durationHours: 2, capacity: 10
  },
  {
    title: "Holiday Gift Wrapping",
    description: "Wrap donated gifts and sort them into age groups for a community gift drive.",
    location: "Neighbourhood Hall",
    category: "Community Support",
    daysAhead: 7, hour: 13, durationHours: 2, capacity: 16
  },
  {
    title: "Community Lunch Setup",
    description: "Set up tables, welcome guests, and help tidy the room after a shared lunch.",
    location: "Riverside Community Centre",
    category: "Community Support",
    daysAhead: 9, hour: 10, durationHours: 3, capacity: 8
  },
  {
    title: "Library Book Drive",
    description: "Sort donated books by age group and pack them for local reading programmes.",
    location: "Westside Community Library",
    category: "Education",
    daysAhead: 12, hour: 13, durationHours: 2, capacity: 6
  },
  {
    title: "Creekside Clean-up",
    description: "Work in small groups to collect litter along the public walking trail.",
    location: "Riverside Creek Trail",
    category: "Environment",
    daysAhead: 14, hour: 9, durationHours: 2, capacity: 20
  }
];

const charity = db.prepare("SELECT user_id FROM users WHERE email = ? AND role = 'charity'")
  .get("charity-demo@example.com");

if (!charity) throw new Error("The demo charity account is missing.");

const demoStudent = db.prepare("SELECT user_id FROM users WHERE email = ? AND role = 'student'")
  .get("student@example.com");
if (!demoStudent) throw new Error("The demo student account is missing.");

const insertEvent = db.prepare(`
  INSERT INTO events (title, description, location, starts_at, ends_at, capacity, created_by, category)
  SELECT ?, ?, ?, ?, ?, ?, ?, ?
  WHERE NOT EXISTS (
    SELECT 1 FROM events
    WHERE created_by = ? AND title = ? AND location = ? AND starts_at > ? AND deleted_at IS NULL
  )
`);

const insertDemoAlert = db.prepare(`
  WITH demo_event AS (
    SELECT event_id FROM events
    WHERE created_by = :charityId AND title = :title AND location = :location
      AND deleted_at IS NULL AND starts_at > :now
    ORDER BY event_id DESC LIMIT 1
  )
  INSERT INTO alerts (user_id, event_id, message)
  SELECT :studentId, demo_event.event_id, :message FROM demo_event
  WHERE NOT EXISTS (
    SELECT 1 FROM alerts
    WHERE alerts.event_id = demo_event.event_id AND user_id = :studentId AND message = :message
  )
`);

const now = new Date();
let added = 0;
let addedAlerts = 0;
transaction(() => {
  for (const event of sampleEvents) {
    const start = new Date(now);
    start.setDate(start.getDate() + event.daysAhead);
    start.setHours(event.hour, 0, 0, 0);
    const end = new Date(start);
    end.setHours(end.getHours() + event.durationHours);

    const result = insertEvent.run(
      event.title, event.description, event.location,
      start.toISOString(), end.toISOString(), event.capacity, charity.user_id, event.category,
      charity.user_id, event.title, event.location, now.toISOString()
    );
    added += result.changes;
    if (event.demoAlert) {
      addedAlerts += insertDemoAlert.run({
        studentId: demoStudent.user_id, charityId: charity.user_id,
        title: event.title, location: event.location, now: now.toISOString(), message: event.demoAlert
      }).changes;
    }
  }
  const demoTitle = "Community Pantry Sorting (Attendance Demo)";
  const demoExists = db.prepare(`
    SELECT 1 FROM events
    WHERE title = ? AND created_by = ? AND deleted_at IS NULL
  `).get(demoTitle, charity.user_id);

  if (!demoExists) {
    const hour = 60 * 60 * 1000;
    const startsAt = new Date(now.getTime() - 26 * hour).toISOString();
    const endsAt = new Date(now.getTime() - 24 * hour).toISOString();
    const demoShift = db.prepare(`
      INSERT INTO events (title, description, location, starts_at, ends_at, capacity, created_by, category)
      VALUES (?, 'Sort donated pantry items.', 'Community Food Hub', ?, ?, 6, ?, 'Food Relief')
    `).run(demoTitle, startsAt, endsAt, charity.user_id);

    db.prepare(
      "INSERT INTO registrations (user_id, event_id, registered_at) VALUES (?, ?, ?)"
    ).run(demoStudent.user_id, demoShift.lastInsertRowid, startsAt);
  }
});

console.log(`Added ${added} demo events. Open or refresh the Event Board to see them.`);
console.log(`Added ${addedAlerts} demo alerts for student@example.com.`);
