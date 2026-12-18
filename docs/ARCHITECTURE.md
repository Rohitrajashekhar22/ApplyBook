# How Applybook handles an application

[Back to Applybook](../README.md) · [API](API.md) · [Database](DATABASE.md) · [Tests](TESTING.md)

A follow-up is part of an application. When a user schedules a call, the app saves the action and date on the same document as the role. The Follow-ups tab reads those documents in due-date order. Archiving the application also takes the call out of that list.

## Where the code lives

| File | Responsibility |
| --- | --- |
| [client/main.jsx](../client/main.jsx) | Loads the signed-in account, manages filters and pagination, and refreshes the dashboard after a save |
| [client/Forms.jsx](../client/Forms.jsx) | Handles registration, login, application edits and settings |
| [client/shared.jsx](../client/shared.jsx) | Sends requests, formats dates and provides shared interface elements |
| [server/index.js](../server/index.js) | Reads configuration, connects to MongoDB and starts the HTTP server |
| [server/app.js](../server/app.js) | Serves the built frontend, parses JSON and handles API errors |
| [server/auth.js](../server/auth.js) | Registers users, verifies passwords and checks sessions |
| [server/jobs.js](../server/jobs.js) | Handles application reads and writes, preferences, counts and CSV export |
| [server/schema.js](../server/schema.js) | Creates collections, validators and indexes |

## Two tabs editing the same job

Suppose one tab has an interview update and another has older notes. The browser sends the version it loaded. The API checks that version, then includes it in the database update filter. The second check matters because another write can arrive between the initial read and the update.

```mermaid
sequenceDiagram
    participant A as Tab A
    participant B as Tab B
    participant API as Express
    participant DB as MongoDB
    A->>API: Save Interview with version 2
    API->>DB: Match job, owner and version 2
    DB-->>API: Record updated to version 3
    API-->>A: 200 OK
    B->>API: Save notes with version 2
    API->>DB: Read the same user's record
    DB-->>API: Current version is 3
    API-->>B: 409 Conflict
```

The user can copy the unsaved notes, reopen the application and apply them to the latest version. The editor does not merge conflicting edits automatically.

## Why the table and cards can show different numbers

The server runs three reads for a dashboard request. One returns a page of matching applications, one counts all matches and one groups all unarchived records by stage. If five of twelve applications match a search, the table reports five while the total card still shows twelve. CSV export uses the filtered list without the page limit.

These reads run independently. A simultaneous edit can briefly make the counts disagree until the next refresh.
