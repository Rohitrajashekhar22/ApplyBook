# Applybook API

[Back to Applybook](../README.md) · [Authentication](../server/auth.js) · [Application routes](../server/jobs.js)

The local base URL is `http://localhost:3000/api`. Send JSON for writes. Registration and login set an HTTP-only session cookie. The browser sends it with subsequent requests to the same origin.

## Try a complete workflow in PowerShell

Run these commands in a second terminal while the app is running. Use a development database. The example creates a separate account and saves one application. It leaves both in the database so you can inspect them.

```powershell
$base = "http://localhost:3000/api"
$account = @{
    name = "Demo"
    email = "demo-$([guid]::NewGuid())@example.com"
    password = [guid]::NewGuid().ToString()
} | ConvertTo-Json

Invoke-RestMethod "$base/register" -Method Post -SessionVariable session -ContentType "application/json" -Body $account

$job = @{
    company = "Northwind"
    role = "Developer Intern"
    location = "Bengaluru"
    stage = "Applied"
    applied = (Get-Date -Format "yyyy-MM-dd")
} | ConvertTo-Json

$created = Invoke-RestMethod "$base/jobs" -Method Post -WebSession $session -ContentType "application/json" -Body $job

$edit = @{
    version = 1
    stage = "Interview"
    action = "Confirm interview time"
    due = (Get-Date).AddDays(1).ToString("yyyy-MM-dd")
} | ConvertTo-Json

Invoke-RestMethod "$base/jobs/$($created.id)" -Method Patch -WebSession $session -ContentType "application/json" -Body $edit
$result = Invoke-RestMethod "$base/jobs?view=Follow-ups" -WebSession $session
$result.rows | Select-Object company, role, stage, action, due, version
Invoke-RestMethod "$base/logout" -Method Post -WebSession $session -ContentType "application/json" -Body "{}"
```

The row should show Northwind, Interview, tomorrow's date and version 2. In an existing application, use the version returned by the latest read.

## Listing and exporting

Both `GET /jobs` and `GET /export` accept these parameters.

| Parameter | Accepted values |
| --- | --- |
| view | Applications, Follow-ups or Archive |
| stage | Applied, Screening, Interview, Offer, Rejected or Withdrawn |
| q | Literal search across company, role and location, up to 100 characters |
| sort | Newest, Oldest, Company or Next step |
| page | Positive page number, starting at 1. CSV includes every matching page |

The list returns `rows`, `total`, `stats`, `size`, `stages` and `profile`. Use the stored stage ID in a query even when a user changes the displayed label. The export uses the user's labels.

## Editing and archiving

To archive a record at version 2, send this body to `PATCH /jobs/:id`.

```json
{"archived": true, "version": 2}
```

Send archive changes separately from ordinary edits. After that archive succeeds, use version 3 to restore it with `archived: false` or permanently delete it with `DELETE /jobs/:id` and a JSON body containing the version. Restore archived records before editing their details.

## Account preferences

`PATCH /preferences` expects the full set of preferences. The labels must be distinct, and the three dashboard cards must refer to different stage IDs.

```json
{
  "name": "Rohit",
  "size": 10,
  "cards": ["Applied", "Screening", "Interview"],
  "labels": {
    "Applied": "Submitted",
    "Screening": "Recruiter call",
    "Interview": "Technical round",
    "Offer": "Offer",
    "Rejected": "Rejected",
    "Withdrawn": "Withdrawn"
  }
}
```

## Errors

The server returns a JSON object with an `error` message. A missing session returns 401. Another user's record returns 404. A duplicate or stale edit returns 409. Malformed JSON returns 400 and a request body over 32 KB returns 413. Registration and login share an in-memory limit of 30 requests per IP per minute. A blocked attempt returns 429.
