# Community Volunteer Board

A local Node.js and SQLite prototype for organising volunteer shifts. Charities publish, edit, and delete their own shifts and view their sign-ups. Students can book shifts and cancel upcoming bookings. SQLite saves accounts, shifts, and registrations.

## Run in VS Code

1. Extract the ZIP into a new folder. Open the extracted `community-volunteer-board` folder in VS Code.
2. Stop the old Volunteer Board server with **Ctrl + C** if it is running on port 3001.
3. Open a VS Code terminal in the folder containing `server.js` and run `node server.js`.
4. Open http://127.0.0.1:3001 in Brave.

Use Node.js 22.13 or newer. SQLite is built in, so there are no npm packages to install. On some Node.js versions, an experimental SQLite warning appears when the server starts.

## Create an account

1. Click **Create an account** on the sign-in page.
2. Enter your name, email address, and password. Choose **Student** or **Charity worker** and click **Create Account**.
3. Sign in with the new account. Both account types land on the Event Board.
4. The Event Board shows the name of the signed-in user.

For this classroom prototype, people select their own role when they create an account.

## Post a volunteer shift

1. Sign in with `charity-demo@example.com` and the demo password `VolunteerDemo123!`. Click **Post a Volunteer Shift** on the Event Board.
2. Enter the event title, description, location, future start time, end time, and number of volunteer places. Use the time zone shown on the form.
3. Click **Publish Shift**. The new event appears on the Event Board and students can register for it.

## Register as a student

1. Sign in with `student@example.com` and the demo password `VolunteerDemo123!`.
2. Open **Community Park Clean-up** by clicking **View Shift Details**.
3. Click **Register for this shift**. The page confirms the booking and updates the number of places available.

## Manage shifts and bookings

- **Students.** Open **My Registrations** from the Event Board to see your bookings. For an upcoming shift, click **Cancel registration**. Choose **Confirm cancellation** to free your place, or **Keep my booking**. Both choices keep you on **My Registrations**.
- **Charity workers.** Open **My Posted Shifts** from the posting page or the Event Board. Each shift you posted shows its registration count and the names of the students who signed up. Click **Edit shift** to update it or **Delete shift** to remove it from the Event Board and student bookings. Existing registrations stay linked when you edit a shift, and capacity cannot be lower than the number of sign-ups.

Startup creates `volunteer.db`, the demo accounts, and a sample shift scheduled for one week after first launch. Sign-in sessions reset when you restart the server. The SQLite file saves accounts, shifts, and registrations. Accounts are stored in the `users` table with a hashed password. To keep existing data when upgrading this version, stop the server and copy your existing `volunteer.db` into the extracted folder before starting the new server.

## Source files

| File | Purpose |
|---|---|
| `server.js` | Handles accounts, sessions, shift posting, bookings, and rosters |
| `db.js` | Creates and seeds the three SQLite tables |
| `pages.js` | Contains the HTML and CSS for the app screens |

This project is configured for local classroom testing.
