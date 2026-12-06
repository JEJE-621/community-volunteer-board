# Community Volunteer Board

Community Volunteer Board is a local Node.js and SQLite prototype for the MIT107 Startup Studio project. It gives charities one place to post volunteer shifts and gives students a way to find shifts, register, and keep track of their credited hours.

**Project author** — Jerele Esmero completed this assessment individually with lecturer approval.

| Account | Main features |
|---|---|
| Student | Search and filter the Event Board, register or cancel, join a waitlist, read alerts, and view attendance and credited hours |
| Charity worker | Create, edit, and delete shifts, see registered students and waitlist counts, and mark attendance after a shift ends |

## Run in VS Code

1. Open the project folder that contains `server.js`, `pages.js`, `db.js`, and the `assets/` folder. If you downloaded the ZIP, extract it first.
2. Open **Terminal → New Terminal** in VS Code. Use Node.js 22.13 or newer. To check your version, run `node -v`.
3. Start the server:

   ```bash
   node server.js
   ```

4. Open [the Volunteer Board](http://127.0.0.1:3001) in Brave. Press **Ctrl + C** in the terminal to stop the server.

SQLite is built into Node.js. The app creates its tables and demo accounts when it starts. The project uses Node.js built-in modules, so you can run it without installing npm dependencies.

### If Node says it cannot find the file

Check the spelling in `node server.js`. The file is named **server.js**. In the VS Code Explorer, make sure it is in the folder you opened. If port 3001 is already in use, stop the earlier server in its terminal and run the command again.

## Dark mode

Open **Profile** and use the **Dark mode** switch in the upper-right corner. Your choice applies to all pages and stays saved in the same browser.

## Create an account

1. Click **Create an account** on the sign-in page.
2. Enter your name, email address, and password. Choose **Student** or **Charity worker** and click **Create Account**.
3. Sign in with the new account. Both account types land on the Event Board.
4. The Event Board shows the name of the signed-in user.

For this classroom prototype, people select their own role when they create an account.

## Navigation and profile

After signing in, use **Event Board**, **My Registrations** (students) or **My Posted Shifts** (charity workers), and **Profile**. Under **Profile**, you can view your email and account type, update your display name, or sign out. The student activity summary shows credited hours, shifts attended, and the next booked shift. The charity summary shows upcoming and completed shifts and registrations for upcoming shifts.

The Event Board shows available spots on each card. Enter a name, location, or keyword and click **Search**. Search includes event descriptions and categories. Use the category dropdown to narrow the results. Select **Spots available only** to hide full events.

## Add sample events

To add nine fictional upcoming events to your local Event Board, run this from your project folder:

```bash
node seed-demo-events.js
```

The upcoming events start 2 to 14 days after you run the command. To test the waitlist, use **Pantry Donation Sorting**. The first student can register for its only spot, and a second student can join the waitlist.

The same command adds **Community Pantry Sorting (Attendance Demo)**, a completed shift with a student already registered, and three test alerts for `student@example.com`. Sign in as the demo charity and expand the completed shift under **My Posted Shifts** to mark attendance. Running the command again skips matching upcoming shifts, the existing attendance demo, and matching alerts.

## Post a volunteer shift

1. Sign in with `charity-demo@example.com` and the demo password `VolunteerDemo123!`. Open **My Posted Shifts** and click **+ Post a Shift**.
2. Enter the event title, description, location, future start time, end time, and number of volunteer places. Use the time zone shown on the form.
3. Click **Publish Shift**. The new event appears on the Event Board and students can register for it.

## Register as a student

1. Sign in with `student@example.com` and the demo password `VolunteerDemo123!`.
2. Click an event row on the Event Board to expand its details.
3. Click **Register for this shift** in the expanded row. It confirms the booking and updates the spot count on the Event Board.

## Manage shifts and bookings

- **Students.** Open **My Registrations** from the Event Board to see your bookings. Expand an upcoming shift and click **Cancel registration**. Choose **Confirm cancellation** to free your place, or **Keep my booking**. Both choices keep you on **My Registrations**.
- **Charity workers.** Open **My Posted Shifts** from the posting page or the Event Board. Expand a shift to see its details and the names of the students who signed up. Click **Edit shift** to update it or **Delete shift** to remove it from the Event Board and student bookings. Existing registrations stay linked when you edit a shift, and capacity cannot be lower than the number of sign-ups.

## Categories, waitlists, alerts and attendance

- Choose a category when posting or editing a shift. Filter by category on the Event Board. Existing shifts default to **Other**.
- Expand a full shift and select **Join waitlist**. The charity can see the number waiting beside the shift in **My Posted Shifts**. When a spot opens, the student receives an in-app alert and can register if the spot is still available. Students can leave the waitlist under **My Registrations**.
- **Alerts** shows the latest 50 messages about schedule or location changes, cancellations, and available spots. The student navbar badge counts all unread alerts and clears when they are all read. Unread messages are highlighted and labelled **New**. **View shift** marks that alert as read, and **←** returns to the list. Use **Mark as read** for a cancelled shift or **Mark all as read** to clear the entire unread count.
- After a shift ends, the charity can expand it in **My Posted Shifts** and mark each student **Attended** or **Absent**. **My Registrations** totals attended shifts using their scheduled duration. Marking a student absent removes that shift’s credited hours.

## Demo and testing checklist

Run `node seed-demo-events.js` first. Use a regular browser window for the charity and a private window or a separate browser profile for a student. For the waitlist test, create a second student account and switch student accounts or use another browser profile. The documented demo password is `VolunteerDemo123!` for both `charity-demo@example.com` and `student@example.com` on a fresh database.

| Test | Steps | Expected result |
|---|---|---|
| Post and find a shift | Publish an upcoming shift as a charity, then search for its title and filter by its category as a student. | The Event Board shows the matching shift and its available places. |
| Fill a shift and join its waitlist | On a fresh seed, register one student for **Pantry Donation Sorting**, then join its waitlist as a second student. | The charity sees **1 of 1 filled · 1 waiting**. The second student sees the shift under **My Waitlist**. |
| Free a place | Cancel the first student’s registration and open **Alerts** as the second student. | A highlighted alert appears and the unread count increases. The second student can now register while the spot is available. |
| Read an alert | Open one demo alert with **View shift**, then use **←** to return. | The opened alert loses its highlight and **New** label. The badge decreases by one, and the other alerts remain unread. |
| Record attendance | As the demo charity, mark the already-registered student **Attended** on **Community Pantry Sorting (Attendance Demo)**. | The demo student sees **Attended** and **2 hours credited** in **My Registrations**. The credited hours also appear in **Profile**. |
| Check ownership | Sign in as a different charity and open **My Posted Shifts**. | Its list contains only shifts posted by that account. |

## System Architecture

The UML sequence diagram shows what happens when a signed-in student selects **Register for this shift** on the Event Board.

```mermaid
sequenceDiagram
    actor Student
    participant Browser
    participant Server as Node.js server
    participant DB as SQLite
    Student->>Browser: Select Register for this shift
    Browser->>Server: POST registration with session and form token
    Server->>Server: Check the student role and form token
    Server->>DB: In a transaction, try to register the student
    Note over Server,DB: The shift must be upcoming, have space, and allow only one booking per student
    DB-->>Server: Return the result and current shift details
    Server-->>Browser: Return the registration status and available spaces
    alt Booking confirmed
        Browser-->>Student: Show the confirmed registration
    else Shift filled before the request completed
        Browser-->>Student: Show the full shift and waitlist option
    end
```

`server.js` handles routing, login, sessions, and role checks. `pages.js` renders HTML on the server and includes browser scripts for shift cards, confirmations, and the theme switch. `db.js` creates and updates the database tables. Registration and cancellation use transactions to keep bookings and available places consistent.

## Database

The server uses `volunteer.db` in the project folder. A fresh database gets demo accounts and a sample shift scheduled for one week after first launch. User accounts are stored with hashed passwords. Accounts, shifts, and bookings persist when you restart the server. Sign-in sessions reset.

To keep your data when moving to a new project folder, stop the server and copy your existing `volunteer.db` beside the new `server.js` before starting it.

| Table | What it stores |
|---|---|
| `users` | Each account’s display name, unique email, password hash, and role |
| `events` | Posted shifts, their schedule, location, category, capacity, and owning charity |
| `registrations` | One booking per student and shift, with attendance status and credited minutes |
| `waitlist` | One waitlist entry per student and shift |
| `alerts` | Messages linked to the recipient and shift, with a timestamp recording when each alert was read |

## Security and prototype limits

- Passwords are hashed with scrypt and a per-password salt. Session IDs are stored in an HttpOnly, SameSite cookie. Signed-in forms such as shift edits and attendance updates use a session token to protect against cross-site requests.
- The server checks account roles and shift ownership before editing shifts or marking attendance. SQLite uses parameterised queries for user-supplied values.
- The prototype runs locally over HTTP. Sign-in sessions are held in memory and end when the server restarts. Charity roles are self-selected at sign-up, and alerts are delivered inside the app.

## Security Audit

### SQL injection review

The review traced browser inputs from the HTTP handlers to the database calls. All 53 `db.prepare()` and `db.exec()` calls across [server.js](server.js), [db.js](db.js), and [seed-demo-events.js](seed-demo-events.js) used fixed SQL text. Where the application supplies values to a query, it binds them through the database API using positional or named placeholders. The Event Board also matches search terms in JavaScript after loading upcoming shifts. This follows the parameterisation guidance in the [OWASP SQL Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html).

| Area reviewed | Evidence |
|---|---|
| Sign-in, sign-up, and profile updates | Email addresses and display names are passed as bound values. Password verification happens in application code. |
| Posting, editing, and deleting shifts | Shift fields, shift IDs, and the charity’s user ID are passed as bound values. |
| Registration, waitlists, attendance, and alerts | The affected user, shift, registration, or alert IDs are bound to fixed statements. |
| Database setup and demo data | Schema and transaction commands use fixed SQL. Demo records use bound values. |

### Local verification

| Check | Observed result |
|---|---|
| Create a demo account using an apostrophe in the name and email address, then update the display name | The account was created and the database stored the updated name as entered. |
| Try a wrong password and the correct password for the demo account | The wrong password returned HTTP 401. The correct password opened the Event Board. |
| Post a shift with apostrophes and a percent sign, then edit its location | The original title and updated location were stored as entered. |
| Search for the posted shift and register for it | A matching search included the shift, an unrelated search excluded it, and the booking was saved for the correct student. |

The review found no user input inserted directly into the SQL text in the files checked. The local checks used a temporary SQLite database and fictional records. The scope was SQL injection prevention in this version of the prototype.

## Social Responsibility Statement

The Community Volunteer Board uses account information, bookings, and attendance records to organise volunteering and credit hours. It does not sell user data, show ads, or use analytics trackers. Passwords are stored as salted hashes. The charity roster shows the names of students registered for that charity’s own shifts, and students can view their own bookings and credited hours.

These choices support the [ACM Code of Ethics and Professional Conduct](https://acm.org/binaries/content/assets/about/acm-code-of-ethics-and-professional-conduct.pdf), especially Principle 1.6 on respecting privacy and Principle 1.2 on avoiding harm. The project ZIP contains fictional demo data through the seed script. Real account and attendance records belong in the local database. Before a public deployment, I would verify charity accounts, enable HTTPS, and define how users can request correction or deletion of their data.

## AI assistance

ChatGPT assisted with feature implementation, debugging, and drafting the demo steps and documentation.

## Push code to GitHub

Run these from your existing Git clone:

```bash
git status --short
git add server.js pages.js db.js seed-demo-events.js README.md .gitignore assets/
git diff --cached --name-only
git commit -m "Update Community Volunteer Board"
git push
```

Check the staged list before committing. The ignore rules keep `node_modules/`, `volunteer.db`, and its local backup and journal files out of new commits. If any of those files were already tracked, check with `git ls-files -- node_modules/ "volunteer.db*"`.

## Source files

| File | Purpose |
|---|---|
| `server.js` | Handles accounts, sessions, shift posting, bookings, and rosters |
| `db.js` | Creates and updates the SQLite tables and adds demo data |
| `seed-demo-events.js` | Adds optional demo shifts for the Event Board and attendance testing |
| `pages.js` | Contains the HTML and CSS for the app screens |
| `assets/` | Contains the sign-in and shared page backgrounds |

This project is configured for local classroom testing.
