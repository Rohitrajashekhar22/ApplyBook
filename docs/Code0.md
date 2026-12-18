# Code0 development log

Status: planned. No Code0 session has been recorded. Use the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) on the project folder. Keep credentials out of prompts. Record what really happened in three to five activities and update the README with the completed entries.

## Suggested development activities

1. Ask Code0 to explain the partial unique index in server/schema.js and suggest a restore-conflict test. Add a test that archives a job, creates a replacement, then attempts to restore the original. Check for 409 and confirm both documents remain intact.
2. Ask Code0 to review the date validation in server/jobs.js. Add leap-year cases to test/api.test.js. Verify that 2028-02-29 succeeds and 2027-02-29 fails.
3. Ask Code0 to review the stale-edit message in client/Forms.jsx. Improve the instructions for recovering unsaved notes. Save conflicting changes in two tabs and verify the older tab cannot overwrite the newer value.
4. Ask Code0 for a CSV regression test with commas, quotes and multiline notes. Check the downloaded file against the original values.

## Record for each completed activity

- Task and file
- Prompt and useful part of the response
- Changes accepted or rejected and why
- Independent test, expected result and observed result
- Final outcome and commit reference
