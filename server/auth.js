import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
const digest = (value) => createHash("sha256").update(value).digest("hex");
const random = () => randomBytes(32).toString("hex");
export function check(condition, message, status = 400) {
  if (!condition)
    throw Object.assign(new Error(message), { status, public: true });
}
export function field(value, max, required = false) {
  check(
    typeof value === "string" &&
      value.trim().length <= max &&
      (!required || value.trim()),
    "Check required fields and text lengths.",
  );
  return value.trim();
}
export function auth(router, db) {
  const users = db.collection("users"),
    sessions = db.collection("sessions");
  const cookie = {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
  const attempts = new Map();
  let reset = 0;
  router.post(["/register", "/login"], async (req, res) => {
    if (Date.now() > reset) {
      attempts.clear();
      reset = Date.now() + 60000;
    }
    const count = (attempts.get(req.ip) || 0) + 1;
    attempts.set(req.ip, count);
    check(count <= 30, "Too many attempts. Wait a minute.", 429);
    const email = field(req.body.email, 254, true).toLowerCase();
    check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), "Enter a valid email.");
    const password = req.body.password;
    check(
      typeof password === "string" &&
        password.length >= 8 &&
        password.length <= 128,
      "Use 8 to 128 characters for your password.",
    );
    let user;
    if (req.path === "/register") {
      const name = field(req.body.name, 50, true),
        salt = random();
      const hash = (await derive(password, salt, 64)).toString("hex");
      const result = await users.insertOne({ name, email, hash, salt });
      user = { name, email, _id: result.insertedId };
    } else {
      user = await users.findOne({ email });
      const hash = await derive(password, user?.salt || random(), 64);
      check(
        user && timingSafeEqual(hash, Buffer.from(user.hash, "hex")),
        "Email or password is incorrect.",
        401,
      );
    }
    const token = random(),
      maxAge = 7 * 86400000;
    await sessions.insertOne({
      userId: user._id,
      token: digest(token),
      expires: new Date(Date.now() + maxAge),
    });
    res
      .cookie("session", token, { ...cookie, maxAge })
      .json({ name: user.name, email });
  });
  router.use(async (req, res, next) => {
    const token = req.headers.cookie?.match(
      /(?:^|; *)session=([a-f0-9]{64})/,
    )?.[1];
    const session =
      token &&
      (await sessions.findOne({
        token: digest(token),
        expires: { $gt: new Date() },
      }));
    check(session, "Sign in again to continue.", 401);
    req.session = session;
    next();
  });
  router.get("/me", async (req, res) =>
    res.json(
      await users.findOne(
        { _id: req.session.userId },
        { projection: { _id: 0, name: 1, email: 1 } },
      ),
    ),
  );
  router.post("/logout", async (req, res) => {
    await sessions.deleteOne({ _id: req.session._id });
    res.clearCookie("session", cookie).json({ ok: true });
  });
}
