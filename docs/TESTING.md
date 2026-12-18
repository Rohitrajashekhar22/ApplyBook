# Testing and debugging

[Back to Applybook](../README.md) · [Integration tests](../test/api.test.js)

## Verification run

The frontend build succeeded with Node.js 24.24.0. The integration tests ran against a local MongoDB 7.0.14 instance. All nine scenarios passed. Node counted ten passing tests because it also counted the parent test. No tests failed or were skipped.

The tests start an Express server on an available port and use two separate cookie sessions. They write to MongoDB and remove the temporary accounts and their records during cleanup.

To repeat the run, point the local `.env` file at a development database and run these commands from the project root.

```sh
npm ci
npm run build
npm test
```

## Automated checks

| Scenario | What the test checks |
| --- | --- |
| Authentication | Unauthenticated access returns 401, duplicate registration returns 409 and the stored password is hashed |
| Validation | Invalid dates, malformed fields, invalid links and incomplete follow-ups are rejected |
| Duplicate prevention | Changing capitalization or surrounding spaces does not bypass the duplicate check |
| Account isolation | A second user cannot list, update or export the first user's application |
| Updates | An interview change updates history and counts, appears in Follow-ups and rejects a stale edit |
| Search and export | Literal search handles a plus sign, filtering and pagination return the expected counts, and CSV guards a formula-like value |
| Archive | Direct deletion fails, restoration works and permanent deletion succeeds after archiving |
| Preferences | Invalid settings fail, a renamed label appears in CSV and the second account retains its own settings |
| Sessions | Signing out revokes access, an incorrect password fails and a valid login restores access |

## Two issues found during development

### The build could not resolve the examples module

Removing the sample data file left an import in the dashboard. The bundler stopped before Express could start. Removing the import, sample-loading function and related button together fixed the build. A new account now starts with an empty list.

### The preferences test could not read labels

The updated test expected a profile in the jobs response. The older endpoint returned the application list without that object. The updated route provides default preferences for accounts without saved settings and reads saved preferences for returning users. The regression test checks both the changed account and an independent second account.

## Manual checks for a release

These checks exercise browser behaviour beyond the HTTP tests.

| Action | Expected result |
| --- | --- |
| Add a role on a phone-sized screen, then reopen it | The saved values are visible and the editor fits the viewport |
| Save different edits from two tabs | The second tab shows a conflict and the first edit remains intact |
| Clear the action and date, then save | The job leaves Follow-ups and stays in Applications |
| Archive a job, add the same role again and restore the older record | The restore is rejected while the replacement is active |
| Export a filtered list spanning two pages | The CSV contains both pages and excludes unrelated applications |

The automated suite does not measure load capacity, test every browser or verify a hosted deployment.
