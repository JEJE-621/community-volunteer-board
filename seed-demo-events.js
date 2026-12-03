const { db } = require("./db");

const sampleEvents = [
  {
    title: "Food Relief Packing",
    description: "Sort donated pantry items and pack grocery boxes for local households.",
    location: "Community Food Hub",
    daysAhead: 3, hour: 10, durationHours: 2, capacity: 12
  },
  {
    title: "Community Garden Working Bee",
    description: "Help water seedlings, weed garden beds, and prepare plots for planting.",
    location: "Riverside Community Garden",
    daysAhead: 5, hour: 9, durationHours: 2, capacity: 10
  },
  {
    title: "Holiday Gift Wrapping",
    description: "Wrap donated gifts and sort them into age groups for a community gift drive.",
    location: "Neighbourhood Hall",
    daysAhead: 7, hour: 13, durationHours: 2, capacity: 16
  },
  {
    title: "Community Lunch Setup",
    description: "Set up tables, welcome guests, and help tidy the room after a shared lunch.",
    location: "Riverside Community Centre",
    daysAhead: 9, hour: 10, durationHours: 3, capacity: 8
  },
  {
    title: "Library Book Drive",
    description: "Sort donated books by age group and pack them for local reading programmes.",
    location: "Westside Community Library",
    daysAhead: 12, hour: 13, durationHours: 2, capacity: 6
  },
  {
    title: "Creekside Clean-up",
    description: "Work in small groups to collect litter along the public walking trail.",
    location: "Riverside Creek Trail",
    daysAhead: 14, hour: 9, durationHours: 2, capacity: 20
  }
];

const charity = db.prepare("SELECT user_id FROM users WHERE email = ? AND role = 'charity'")
  .get("charity-demo@example.com");

if (!charity) throw new Error("The demo charity account is missing.");

const insertEvent = db.prepare(`
  INSERT INTO events (title, description, location, starts_at, ends_at, capacity, created_by)
  SELECT ?, ?, ?, ?, ?, ?, ?
  WHERE NOT EXISTS (
    SELECT 1 FROM events
    WHERE created_by = ? AND title = ? AND location = ? AND starts_at > ?
  )
`);

const now = new Date();
let added = 0;
db.exec("BEGIN IMMEDIATE");
try {
  for (const event of sampleEvents) {
    const start = new Date(now);
    start.setDate(start.getDate() + event.daysAhead);
    start.setHours(event.hour, 0, 0, 0);
    const end = new Date(start);
    end.setHours(end.getHours() + event.durationHours);

    const result = insertEvent.run(
      event.title, event.description, event.location,
      start.toISOString(), end.toISOString(), event.capacity, charity.user_id,
      charity.user_id, event.title, event.location, now.toISOString()
    );
    added += result.changes;
  }
  db.exec("COMMIT");
} catch (error) {
  db.exec("ROLLBACK");
  throw error;
}

console.log(`Added ${added} demo events. Open or refresh the Event Board to see them.`);
