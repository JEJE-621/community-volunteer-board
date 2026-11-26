# Community Volunteer Board

A local Node.js and SQLite prototype with four screens: Login, Event Board, Shift Details, and Post a Volunteer Shift. Charities can publish shifts and students can register for them. SQLite saves shifts and registrations and prevents duplicate registrations.

## Run in VS Code

1. Extract the ZIP into a new folder. Open the extracted `community-volunteer-board` folder in VS Code.
2. Stop the old Volunteer Board server with **Ctrl + C** if it is running on port 3001.
3. Open a VS Code terminal in the folder containing `server.js` and run `node server.js`.
4. Open http://127.0.0.1:3001 in Brave.

Use Node.js 22.13 or newer. SQLite is built in, so there are no npm packages to install. On some Node.js versions, an experimental SQLite warning appears when the server starts.

## Post a volunteer shift

1. Sign in with `charity-demo@example.com` and the demo password `VolunteerDemo123!`.
2. Enter the event title, description, location, future start time, end time, and number of volunteer places. Use the time zone shown on the form.
3. Click **Publish Shift**. The new event appears on the Event Board and students can register for it.

## Register as a student

1. Sign in with `student@example.com` and the demo password `VolunteerDemo123!`.
2. Open **Community Park Clean-up** by clicking **View Shift Details**.
3. Click **Register for this shift**. The page confirms the booking and updates the number of places available.

Startup creates `volunteer.db`, the demo accounts, and a sample shift scheduled for one week after first launch. Sign-in sessions reset when you restart the server. Shifts and registrations are saved in the SQLite file. To keep existing data when upgrading this version, stop the server and copy your existing `volunteer.db` into the extracted folder before starting the new server.

## Source files

| File | Purpose |
|---|---|
| `server.js` | Handles sign-in, sessions, event posting and registration |
| `db.js` | Creates and seeds the three SQLite tables |
| `pages.js` | Contains the HTML and CSS for all four screens |

This project is configured for local classroom testing.
