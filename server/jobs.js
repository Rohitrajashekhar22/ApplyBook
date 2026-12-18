import { ObjectId } from "mongodb";
import { check, field } from "./auth.js";
import { stages } from "./schema.js";

function day(v) {
  check(
    typeof v === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(v) &&
      Number.isFinite(Date.parse(v)) &&
      new Date(v).toISOString().startsWith(v),
    "Enter a valid date.",
  );
  return v;
}
function details(d) {
  const company = field(d.company, 80, true),
    role = field(d.role, 100, true);
  const location = field(d.location ?? "", 80),
    notes = field(d.notes ?? "", 3000),
    link = field(d.link ?? "", 1000);
  check(
    !link || (/^https?:\/\//i.test(link) && URL.canParse(link)),
    "Use an http or https job link.",
  );
  const stage = d.stage;
  check(stages.includes(stage), "Choose a valid stage.");
  const applied = day(d.applied),
    due = d.due ? day(d.due) : "",
    action = field(d.action ?? "", 100);
  check(!due || due >= applied, "Follow-up cannot precede the application.");
  check(
    Boolean(action) === Boolean(due),
    "Add both a next step and its date, or clear both.",
  );
  const key = JSON.stringify(
    [company, role, location].map((s) => s.toLowerCase().replace(/\s+/g, " ")),
  );
  return {
    company,
    role,
    location,
    notes,
    link,
    stage,
    applied,
    due,
    action,
    key,
  };
}
function csvCell(value) {
  const safe = /^\s*[=+\-@]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function jobs(router, db) {
  const collection = db.collection("applications");
  const users = db.collection("users");
  // Stable stage IDs keep existing jobs and saved filters valid after renaming.
  router.patch("/preferences", async (req, res) => {
    const name = field(req.body.name, 50, true);
    const { cards, size } = req.body;
    const labels = Object.fromEntries(
      stages.map((id) => [id, field(req.body.labels?.[id], 26, true)]),
    );
    const names = Object.values(labels).map((label) => label.toLowerCase());
    check(
      new Set(names).size === stages.length && !names.includes("all stages"),
      "Give each stage a different name.",
    );
    check(
      Array.isArray(cards) &&
        cards.length === 3 &&
        new Set(cards).size === 3 &&
        cards.every((id) => stages.includes(id)),
      "Choose three different stages.",
    );
    check(
      Number.isInteger(size) && size >= 1 && size <= 50,
      "Choose 1 to 50 rows.",
    );
    await users.updateOne(
      { _id: req.session.userId },
      { $set: { name, preferences: { labels, cards, size } } },
    );
    res.json({ ok: true });
  });
  router.use(async (req, res, next) => {
    const user = await users.findOne(
      { _id: req.session.userId },
      { projection: { name: 1, preferences: 1 } },
    );
    req.profile = {
      name: user.name,
      labels: Object.fromEntries(stages.map((s) => [s, s])),
      cards: ["Applied", "Interview", "Offer"],
      size: 8,
      ...user.preferences,
    };
    next();
  });
  router.get(["/jobs", "/export"], async (req, res) => {
    const {
      view = "Applications",
      stage = "",
      q = "",
      sort = "Newest",
      page = "1",
    } = req.query;
    check(
      ["Applications", "Follow-ups", "Archive"].includes(view) &&
        ["Newest", "Oldest", "Company", "Next step"].includes(sort),
      "Invalid view or sort.",
    );
    check(
      typeof page === "string" && /^[1-9]\d{0,5}$/.test(page),
      "Invalid page.",
    );
    const userId = req.session.userId;
    const match = { userId, archived: view === "Archive" };
    if (view === "Follow-ups") match.due = { $ne: "" };
    if (stage) {
      check(stages.includes(stage), "Invalid stage.");
      match.stage = stage;
    }
    const search = field(q, 100);
    if (search) {
      const literal = new RegExp(
        search.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&"),
        "i",
      );
      match.$or = ["company", "role", "location"].map((key) => ({
        [key]: literal,
      }));
    }
    const order = {
      Newest: { applied: -1 },
      Oldest: { applied: 1 },
      Company: { company: 1 },
      "Next step": { missing: 1, due: 1 },
    }[sort];
    const pipeline = [
      { $match: match },
      { $addFields: { missing: { $eq: ["$due", ""] } } },
      { $sort: { ...order, _id: -1 } },
      { $project: { userId: 0, key: 0, missing: 0 } },
    ];
    if (req.path === "/export") {
      const keys = [
        "company",
        "role",
        "location",
        "stage",
        "applied",
        "action",
        "due",
        "link",
        "notes",
      ];
      res.attachment("applications.csv").type("text/csv");
      res.write(keys.join(",") + "\r\n");
      for await (const row of collection.aggregate(pipeline))
        res.write(
          keys
            .map((k) =>
              csvCell(k === "stage" ? req.profile.labels[row.stage] : row[k]),
            )
            .join(",") + "\r\n",
        );
      return res.end();
    }
    const { size } = req.profile;
    const [rows, total, counts] = await Promise.all([
      collection
        .aggregate([
          ...pipeline,
          { $skip: (Number(page) - 1) * size },
          { $limit: size },
        ])
        .toArray(),
      collection.countDocuments(match),
      collection
        .aggregate([
          { $match: { userId, archived: false } },
          { $group: { _id: "$stage", n: { $sum: 1 } } },
        ])
        .toArray(),
    ]);
    const stats = Object.fromEntries(counts.map((c) => [c._id, c.n]));
    stats.All = counts.reduce((sum, c) => sum + c.n, 0);
    res.json({ rows, total, stats, size, stages, profile: req.profile });
  });
  router.post("/jobs", async (req, res) => {
    const values = details(req.body),
      at = new Date();
    const result = await collection.insertOne({
      ...values,
      userId: req.session.userId,
      updatedAt: at,
      archived: false,
      version: 1,
      history: [{ at, event: "Added · " + req.profile.labels[values.stage] }],
    });
    res.status(201).json({ id: result.insertedId });
  });
  router.use("/jobs/:id", async (req, res, next) => {
    check(/^[a-f0-9]{24}$/.test(req.params.id), "Invalid application ID.");
    const filter = {
      _id: new ObjectId(req.params.id),
      userId: req.session.userId,
    };
    const job = await collection.findOne(filter);
    check(job, "Application not found.", 404);
    check(
      req.body.version === job.version,
      "This application changed. Close and reopen it.",
      409,
    );
    req.job = job;
    req.filter = { ...filter, version: job.version };
    next();
  });
  router.patch("/jobs/:id", async (req, res) => {
    const old = req.job;
    let changes, event;
    if (Object.hasOwn(req.body, "archived")) {
      check(
        typeof req.body.archived === "boolean" &&
          old.archived !== req.body.archived,
        "Invalid archive request.",
      );
      changes = { archived: req.body.archived };
      event = changes.archived ? "Archived" : "Restored";
    } else {
      check(!old.archived, "Restore before editing.");
      changes = details({ ...old, ...req.body });
      event =
        old.stage !== changes.stage
          ? req.profile.labels[old.stage] +
            " → " +
            req.profile.labels[changes.stage]
          : old.due && !changes.due
            ? "Cleared · " + old.action
            : "Updated details";
    }
    const at = new Date();
    const result = await collection.updateOne(req.filter, {
      $set: { ...changes, updatedAt: at },
      $inc: { version: 1 },
      $push: { history: { $each: [{ at, event }], $slice: -50 } },
    });
    check(result.modifiedCount, "Refresh and try again.", 409);
    res.json({ ok: true });
  });
  router.delete("/jobs/:id", async (req, res) => {
    check(req.job.archived, "Archive before deleting.");
    const result = await collection.deleteOne({
      ...req.filter,
      archived: true,
    });
    check(result.deletedCount, "Refresh and try again.", 409);
    res.json({ ok: true });
  });
}
