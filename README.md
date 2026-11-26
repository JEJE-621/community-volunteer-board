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

SQLite is built into Node.js. The app creates its tables and demo accounts when it starts. Run the app directly with the command above.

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

The Event Board shows available spots on each card. Search by event title or location, or select **Spots available only** to hide full events.

## Post a volunteer shift

1. Sign in with `charity-demo@example.com` and the demo password `VolunteerDemo123!`. Open **My Posted Shifts** and click **+ Post a Shift**.
2. Enter the event title, description, location, future start time, end time, and number of volunteer places. Use the time zone shown on the form.
3. Click **Publish Shift**. The new event appears on the Event Board and students can register for it.

## Register as a student

1. Sign in with `student@example.com` and the demo password `VolunteerDemo123!`.
2. Open **Community Park Clean-up** by clicking **View Shift Details**.
3. Click **Register for this shift**. The page confirms the booking and updates the number of places available.

## Manage shifts and bookings

- **Students.** Open **My Registrations** from the Event Board to see your bookings. For an upcoming shift, click **Cancel registration**. Choose **Confirm cancellation** to free your place, or **Keep my booking**. Both choices keep you on **My Registrations**.
- **Charity workers.** Open **My Posted Shifts** from the posting page or the Event Board. Each shift you posted shows its registration count and the names of the students who signed up. Click **Edit shift** to update it or **Delete shift** to remove it from the Event Board and student bookings. Existing registrations stay linked when you edit a shift, and capacity cannot be lower than the number of sign-ups.

## Database

The server uses `volunteer.db` in the project folder. A fresh database gets demo accounts and a sample shift scheduled for one week after first launch. User accounts are stored with hashed passwords. Accounts, shifts, and bookings persist when you restart the server. Sign-in sessions reset.

To keep your data when moving to a new project folder, stop the server and copy your existing `volunteer.db` beside the new `server.js` before starting it.

## Push code to GitHub

Run these from your existing Git clone:

```bash
git status --short
git add server.js pages.js db.js README.md .gitignore assets/
git diff --cached --name-only
git commit -m "Update Community Volunteer Board"
git push
```

Check the staged list before committing. The ignore rules keep `node_modules/`, `volunteer.db`, and its local backup and journal files out of new commits. If any of those files were already tracked, check with `git ls-files -- node_modules/ "volunteer.db*"`.

## Source files

| File | Purpose |
|---|---|
| `server.js` | Handles accounts, sessions, shift posting, bookings, and rosters |
| `db.js` | Creates and seeds the three SQLite tables |
| `pages.js` | Contains the HTML and CSS for the app screens |
| `assets/` | Contains the sign-in and shared page backgrounds |

This project is configured for local classroom testing.
