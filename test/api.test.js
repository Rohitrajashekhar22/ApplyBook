import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { setup } from "../server/schema.js";
import { appFor } from "../server/app.js";

test("Applybook API with MongoDB", async (t) => {

  // Load environment variables
  process.loadEnvFile();

  const client = new MongoClient(process.env.MONGODB_URI);
  const db = client.db();
  const users = [];

  // Start temporary test server
  const server = appFor(db).listen(0, "127.0.0.1");

  await new Promise((resolve) => {
    server.once("listening", resolve);
  });

  // Remove test data after testing
  t.after(async () => {
    server.close();

    for (const userId of users) {
      await db.collection("applications").deleteMany({ userId });
      await db.collection("sessions").deleteMany({ userId });
      await db.collection("users").deleteOne({ _id: userId });
    }

    await client.close();
  });

  // Initialize database
  await setup(db);

  // Simulate browser requests
  function browser() {
    let cookie = "";

    return async (path, method = "GET", body, status = 200) => {

      const res = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api/" + path,
        {
          method,
          headers: {
            cookie,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      );

      const text = await res.text();

      assert.equal(res.status, status, text);

      if (res.headers.has("set-cookie")) {
        cookie = res.headers.get("set-cookie").split(";")[0];
      }

      return path.startsWith("export")
        ? text
        : JSON.parse(text);
    };
  }

  // Create two independent users
  const a = browser();
  const b = browser();

  const credentials = {
    name: "Test",
    email: randomUUID() + "@example.com",
    password: randomUUID(),
  };

  // Temporary application for testing
  const job = {
    company: "A+B",
    role: "Developer",
    applied: "2026-01-03",
    stage: "Applied",
    notes: "=1+2",
  };

  let path;

  // TEST 1: Authentication and registration

  await t.test("Authentication and registration", async () => {

    await a("jobs", "GET", undefined, 401);

    for (const request of [a, b]) {

      const account = {
        ...credentials,
        email: request === a
          ? credentials.email
          : randomUUID() + "@example.com",
      };

      await request("register", "POST", account);

      const user = await db.collection("users").findOne({
        email: account.email,
      });

      users.push(user._id);

      assert.ok(
        user.hash &&
        user.hash !== account.password &&
        !user.password
      );
    }

    // Duplicate registration
    await a("register", "POST", credentials, 409);
  });

  // TEST 2: Input validation

  await t.test("Input validation", async () => {

    const invalidInputs = [
      { company: " " },
      { applied: "2026-02-31" },
      { stage: "invalid" },
      { link: "javascript:test" },
      { due: "2026-01-05" },
      { action: "Call", due: "2026-01-01" },
      { role: { $ne: null } },
    ];

    for (const invalid of invalidInputs) {
      await a("jobs", "POST", {
        ...job,
        ...invalid,
      }, 400);
    }
  });

  // TEST 3: Create application and prevent duplicates

  await t.test("Create application and prevent duplicates", async () => {

    const result = await a("jobs", "POST", job, 201);

    path = "jobs/" + result.id;

    await a("jobs", "POST", {
      ...job,
      company: " a+b ",
    }, 409);
  });

  // TEST 4: User data privacy

  await t.test("User data privacy", async () => {

    const result = await b("jobs");

    assert.equal(result.total, 0);

    await b(path, "PATCH", {
      version: 1,
      stage: "Offer",
    }, 404);

    assert.ok(!(await b("export")).includes("A+B"));
  });

  // TEST 5: Application updates and history

  await t.test("Application updates and history", async () => {

    await a(path, "PATCH", {
      version: 1,
      stage: "Interview",
      action: "Call",
      due: "2026-01-05",
    });

    // Reject outdated application updates
    await a(path, "PATCH", {
      version: 1,
      stage: "Offer",
    }, 409);

    const result = await a("jobs?view=Follow-ups");

    assert.equal(result.stats.Interview, 1);

    assert.equal(
      result.rows[0].history[1].event,
      "Applied → Interview"
    );
  });

  // TEST 6: Search, filtering, pagination and CSV export

  await t.test("Search, filters and pagination", async () => {

    for (let i = 0; i < 8; i++) {
      await a("jobs", "POST", {
        ...job,
        company: "Firm " + i,
      }, 201);
    }

    const page = await a("jobs?page=2");
    assert.equal(page.rows.length, 1);

    const filtered = await a("jobs?stage=Applied");
    assert.equal(filtered.total, 8);

    const search = await a("jobs?q=%2B");
    assert.equal(search.total, 1);

    const csv = await a("export?q=%2B");
    assert.ok(csv.includes("'=1+2"));
  });

  // TEST 7: Archive, restore and delete

  await t.test("Archive, restore and delete", async () => {

    // Prevent direct deletion
    await a(path, "DELETE", {
      version: 2,
    }, 400);

    // Archive
    await a(path, "PATCH", {
      archived: true,
      version: 2,
    });

    assert.equal(
      (await a("jobs?view=Archive")).total,
      1
    );

    // Restore
    await a(path, "PATCH", {
      archived: false,
      version: 3,
    });

    // Archive again
    await a(path, "PATCH", {
      archived: true,
      version: 4,
    });

    // Permanent deletion
    await a(path, "DELETE", {
      version: 5,
    });

    assert.equal(
      (await a("jobs?view=Archive")).total,
      0
    );
  });

  // TEST 8: User preferences and customization

  await t.test("User preferences and customization", async () => {

    const before = await a("jobs");

    const settings = {
      ...before.profile,
      size: 3,
      labels: {
        ...before.profile.labels,
        Applied: "Sent",
      },
    };

    // Reject invalid page size
    await a("preferences", "PATCH", {
      ...settings,
      size: 0,
    }, 400);

    // Reject duplicate dashboard cards
    await a("preferences", "PATCH", {
      ...settings,
      cards: ["Applied", "Applied", "Offer"],
    }, 400);

    // Save valid settings
    await a("preferences", "PATCH", settings);

    const after = await a("jobs");

    assert.equal(after.rows.length, 3);

    assert.equal(
      after.profile.labels.Applied,
      "Sent"
    );

    // Ensure other users remain unaffected
    assert.equal(
      (await b("jobs")).profile.labels.Applied,
      "Applied"
    );

    // Verify customized CSV export
    assert.ok(
      (await a("export")).includes('"Sent"')
    );
  });

  // TEST 9: Logout and login

  await t.test("Logout and login", async () => {

    await a("logout", "POST", {});

    await a("me", "GET", undefined, 401);

    // Incorrect password
    await a("login", "POST", {
      ...credentials,
      password: "incorrect",
    }, 401);

    // Correct password
    await a("login", "POST", credentials);

    const user = await a("me");

    assert.equal(user.name, "Test");
  });

});