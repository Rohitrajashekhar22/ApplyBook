# Applybook

Applybook is a personal job application tracker built with MongoDB, Express, React and Node.js. It keeps the original job posting, your notes and the next thing you need to do together in one place.

The question I wanted to answer was simple. **Who do I need to follow up with today?** When you're applying for internships, the job description might be on a careers page, the interview details in an email and the date you applied in a spreadsheet. Even if you keep the spreadsheet up to date, it's easy to forget that you promised to send someone a portfolio on Friday.

In Applybook, you can put “Send portfolio” and Friday's date on the application itself. It then shows up in **Follow-ups**, alongside your other upcoming and overdue tasks.

![Applybook dashboard showing the application list, stage counts and next steps](docs/dashboard.png)

[Edit an application](docs/editor.png) · [Account settings](docs/settings.png) · [Mobile view](docs/mobile.png)

The screenshots use fictional applications. A new account starts with an empty list.

## How it works

1. **Save the application.** Enter the company, role, stage and application date. You can also keep the location, job posting URL and notes.
2. **Plan the next step.** Add an action and a due date. The Follow-ups tab lists scheduled actions in date order and highlights overdue items. Clear the action when you're done or replace it with the next one.
3. **Update the stage.** Open the company name to edit the application. Expand **Activity history** to see when you changed stages, updated details or archived the record.
4. **Keep the list manageable.** Search by company, role or location. Filter by stage, sort the results or export every matching page to CSV.
5. **Archive finished applications.** You can restore an archived entry or permanently delete it after confirmation.

The dashboard counts all unarchived applications, even while you're searching. The table and CSV follow the current filters. For example, searching for Bengaluru narrows the list without changing your overall interview count.

### Personal settings

Click your name in the header to rename the six stages, choose three stage counts to display beside the total, change your display name or set the page size from 1 to 50 rows.

The default stages are Applied, Screening, Interview, Offer, Rejected and Withdrawn. You can move directly between them. If a company schedules an interview without a screening call, you can record exactly that.

## Run locally

You'll need Node.js 22.13 or later, npm and either a local MongoDB server or a MongoDB Atlas cluster. Run the commands from the directory containing `package.json`.

### 1. Configure MongoDB

Copy `.env.example` to `.env`. In PowerShell, run this once if you don't already have a `.env` file.

```powershell
Copy-Item .env.example .env
```

On macOS or Linux, use `cp .env.example .env`.

For a local MongoDB server, use the following value in `.env`.

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/applybook
```

For Atlas, use your cluster's driver connection string with the database name before the query string. Allow your IP address in Atlas and use a database account that can create collections and indexes.

```dotenv
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@CLUSTER_HOST/applybook?retryWrites=true&w=majority
```

Use only one `MONGODB_URI`. Keep credentials in `.env` and leave the example file free of secrets.

### 2. Install and start

```sh
npm ci
npm start
```

Open [http://localhost:3000](http://localhost:3000) and select **New here? Create account**. Choose a password between 8 and 128 characters.

The start command builds the React frontend with esbuild and starts Express. One terminal is enough. Restart the command after editing the source. To use a different port, add `PORT=4000` to `.env` and open the corresponding address.

On Windows, you can also run `Start.cmd`. It creates `.env` from the template if needed, installs missing dependencies and starts the app.

## Architecture

React handles the forms, filters and dashboard. Express serves the compiled frontend and handles requests under `/api`. Only the server connects to MongoDB, using the official Node.js driver.

```mermaid
flowchart TD
    UI["React in the browser"] -->|"HTTP requests"| Web["Express on Node.js"]
    Web --> Static["Compiled JavaScript and CSS"]
    Web -->|"/api"| API["Express API router"]
    API --> Auth["Registration and login"]
    API --> Guard["Session check"]
    Auth --> Users[("Users")]
    Auth --> Sessions[("Sessions")]
    Guard --> Sessions
    Guard --> Jobs["Applications, follow-ups and CSV"]
    Guard --> Settings["Account preferences"]
    Settings --> Users
    Jobs --> Apps[("Applications")]
    Jobs -->|"Read labels and page size"| Users
```

### What happens when you save an edit?

Suppose you move an application from **Applied** to **Interview** and schedule a call.

1. React sends a `PATCH /api/jobs/:id` request with the changed details and the version of the record you opened.
2. Express checks the session cookie. It looks up the application using both the application ID and the signed-in user's ID.
3. The server validates the fields. A follow-up needs both an action and a date, and the date cannot be earlier than the application date.
4. MongoDB updates the fields, increments the version and appends a history entry in a single write. React then reloads the list and stage counts.

If you opened the same application in two tabs, the first save changes the version. Saving the older copy returns `409 Conflict`. That gives you a chance to reopen the latest record before making another edit.

### Data model

| Collection | What it stores | Relationship |
| --- | --- | --- |
| `users` | Name, unique email, password salt and hash, optional dashboard preferences | One account can own many applications and sessions |
| `sessions` | Token digest, user ID and expiry time | Each session belongs to one user |
| `applications` | Company, role, dates, stage, notes, job link, next action, archive flag, version and history | Each application belongs to one user |

A few implementation choices affect how the app behaves.

- **Duplicate applications.** The server normalizes case and spacing in the company, role and location. A partial unique index prevents two active entries with the same combination for one user. Archiving the older entry makes it possible to apply again.
- **Stage names.** Each job stores a stable stage identifier. Renaming Applied to Submitted only changes the user's preferences. Existing jobs still appear under the right filter, the CSV uses the new label and earlier history entries keep their original wording.
- **Dates and history.** Application and follow-up dates are calendar days in `YYYY-MM-DD` format. History entries use timestamps. The latest 50 entries live in the application document so opening the editor doesn't require a separate history request.
- **Authentication.** Node's `scrypt` hashes passwords with a random salt. The browser receives an HTTP-only session cookie. MongoDB stores a digest of the token. Sessions expire after seven days, and signing out removes the current session.

## API reference

All routes below use the `/api` prefix. Registration and login create a session. The remaining routes require that session. Send JSON for write requests.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/register` | Create an account with a name, email and password |
| POST | `/login` | Sign in with email and password |
| GET | `/me` | Read the signed-in user's name and email |
| POST | `/logout` | End the session using an empty JSON object |
| GET | `/jobs` | Return applications, total matches, stage counts and preferences |
| POST | `/jobs` | Create an application and return its ID |
| PATCH | `/jobs/:id` | Edit, archive or restore an application using its current version |
| DELETE | `/jobs/:id` | Permanently delete an archived application using its current version |
| PATCH | `/preferences` | Save display name, stage labels, dashboard cards and page size |
| GET | `/export` | Download matching applications as CSV |

For example, this request lists interviews in Bengaluru, ordered by the next scheduled action.

```http
GET /api/jobs?view=Applications&stage=Interview&q=Bengaluru&sort=Next%20step&page=1
```

The API returns `400` for invalid input, `401` for a missing or expired session, `404` when an application is missing or belongs to someone else, and `409` for a duplicate or an outdated edit.

## Testing

Run the integration tests from the project root with a development database configured in `.env`.

```sh
npm test
```

[The test file](test/api.test.js) starts a temporary Express server on a free port and sends HTTP requests to it. It creates two test accounts in MongoDB so it can check what happens when one user tries to view, edit or export the other user's data. The cleanup step removes the test accounts and their associated records.

The nine scenarios cover registration and password storage, input validation, duplicates, account isolation, history and conflicting edits, search and CSV export, archiving and deletion, preferences, and signing back in.

### Quick browser checks

| Try this | Expected result |
| --- | --- |
| Save a follow-up dated before the application | The editor explains the date error |
| Save the same company, role and location with different capitalization | The second entry is rejected |
| Rename a stage and refresh the page | The new label remains visible on existing applications |
| Archive a job with a scheduled call | It leaves Follow-ups and appears in Archive |
| Filter the list and export it | The CSV includes matching records from every page |

## Current limitations

- Each application has one upcoming action. A second action replaces the first.
- Follow-ups appear inside the app. There are no email reminders or calendar invitations.
- Stage names are editable, but each account has six stages.
- The duplicate check cannot distinguish two openings with the same company, role and location. A posting ID would help with that case.
- There is no self-service password reset.

