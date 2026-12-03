# Community Volunteer Board

A local Node.js and SQLite prototype for organising volunteer shifts. Charities publish, edit, and delete their own shifts and view their sign-ups. Students can book shifts and cancel upcoming bookings. SQLite saves accounts, shifts, and registrations.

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

After signing in, use **Event Board**, **My Registrations** (students) or **My Posted Shifts** (charity workers), and **Profile**. Under **Profile**, you can view your email and account type, update your display name, or sign out.

The Event Board shows available spots on each card. Enter a name, location, or keyword and click **Search**. Search includes event descriptions and categories. Select **Spots available only** to hide full events.

## Add sample events

To add six fictional upcoming events to your local Event Board, run this once from your project folder:

```bash
node seed-demo-events.js
```

The upcoming events start 3 to 14 days after you run the command. The same command adds **Community Pantry Sorting (Attendance Demo)**, a completed shift with a student already registered. Sign in as the demo charity and expand the shift under **My Posted Shifts** to mark attendance. Running the command again skips matching upcoming shifts and the existing attendance demo.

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
- Expand a full shift and select **Join waitlist**. A student on the waitlist receives an in-app alert when a spot opens. The alert does not reserve a spot. Register through the shift when space is available, or leave the waitlist under **My Registrations**.
- Open **Alerts** to see changes to a shift’s schedule or location, cancellations, and waitlist updates. Alerts stay in the application.
- After a shift ends, the charity can expand it in **My Posted Shifts** and mark each student **Attended** or **Absent**. **My Registrations** totals attended shifts using their scheduled duration. Marking a student absent removes that shift’s credited hours.

## Database

The server uses `volunteer.db` in the project folder. A fresh database gets demo accounts and a sample shift scheduled for one week after first launch. User accounts are stored with hashed passwords. Accounts, shifts, and bookings persist when you restart the server. Sign-in sessions reset.

To keep your data when moving to a new project folder, stop the server and copy your existing `volunteer.db` beside the new `server.js` before starting it.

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
