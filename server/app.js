import express from "express";
import { auth, check } from "./auth.js";
import { jobs } from "./jobs.js";
export function appFor(db) {
  const app = express(),
    router = express.Router();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    res.set("X-Content-Type-Options", "nosniff");
    next();
  });
  app.use(express.static("public"));
  router.use(express.json({ limit: "32kb" }));
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET")
      check(
        req.is("application/json") && req.body && !Array.isArray(req.body),
        "Send a JSON object.",
      );
    next();
  });
  auth(router, db);
  jobs(router, db);
  router.use((req, res) =>
    res.status(404).json({ error: "Unknown endpoint." }),
  );
  app.use("/api", router);
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.code === 11000)
      return res
        .status(409)
        .json({
          error: req.path.endsWith("register")
            ? "Email already registered."
            : "You already track this role at this company and location.",
        });
    if (err.public) return res.status(err.status).json({ error: err.message });
    if (err.status === 400 || err.status === 413)
      return res
        .status(err.status)
        .json({ error: "Invalid or oversized JSON." });
    console.error(err.name, err.code);
    res
      .status(500)
      .json({ error: "Could not process your request. Please try again." });
  });
  return app;
}
