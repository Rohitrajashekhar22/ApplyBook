# MongoDB data model

[Back to Applybook](../README.md) · [Collection setup](../server/schema.js)

The account ID links each application and session to its owner. Preferences belong to the user document. An application contains its own recent activity history.

```mermaid
erDiagram
    USERS ||--o{ APPLICATIONS : owns
    USERS ||--o{ SESSIONS : opens
    USERS {
        ObjectId _id PK
        string email UK
        string name
        string salt
        string hash
        object preferences
    }
    SESSIONS {
        ObjectId _id PK
        ObjectId userId FK
        string token UK
        date expires
    }
    APPLICATIONS {
        ObjectId _id PK
        ObjectId userId FK
        string company
        string role
        string location
        string stage
        string applied
        string link
        string notes
        string action
        string due
        string key
        boolean archived
        int version
        date updatedAt
        array history
    }
```

The foreign keys in the diagram describe references checked by the application. MongoDB does not automatically enforce these relationships.

## What the database enforces

| Collection | Index | Purpose |
| --- | --- | --- |
| users | Unique email | Prevent duplicate registrations after email normalization |
| sessions | Unique token digest | Look up a session from the cookie token's SHA-256 digest |
| sessions | Expiry with a zero-second TTL | Remove expired sessions in the background |
| applications | Unique userId and key where archived is false | Prevent duplicate active applications per user |
| applications | userId, archived, applied descending | Support queries by owner, archive state and application date |
| applications | userId, archived, due ascending | Support queries by owner, archive state and follow-up date |

The API checks session expiry on every protected request because background deletion may take time.

## Why a restore can fail

A user archives a Developer role at Northwind in Bengaluru, then applies for the same role again. Both records can exist because only one is active. Restoring the older record would create two active entries with the same key, so the database rejects the change. The user can keep the older entry archived or archive the newer one first.

The key is a JSON array serialized as a string. The server trims each field, converts it to lowercase and collapses repeated spaces. Distinct job postings with identical company, role and location still share a key.

## Dates, labels and history

- Applied and due dates use YYYY-MM-DD. Event times and session expiry use BSON dates.
- The API validates calendar dates and requires both an action and due date when scheduling a follow-up.
- An account can rename Interview to Technical round. Stored stage IDs stay the same, so existing records still match the filter.
- Each successful edit increments the version and appends one event. Only the latest 50 events are kept. History records a summary, so it cannot restore an earlier copy of the notes.

Startup creates validators for new collections. Updating an existing collection's validator requires a separate database change.
