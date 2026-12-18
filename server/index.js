import { existsSync } from "node:fs";
import { MongoClient } from "mongodb";
import { appFor } from "./app.js";
import { setup } from "./schema.js";
if (existsSync(".env")) process.loadEnvFile();
if (!process.env.MONGODB_URI) throw Error("Add MONGODB_URI to .env first.");
const client = new MongoClient(process.env.MONGODB_URI, {
  serverSelectionTimeoutMS: 10000,
});
try {
  await client.connect();
  const db = client.db();
  await setup(db);
  const port = Number(process.env.PORT || 3000);
  appFor(db).listen(port, () =>
    console.log("Applybook is ready at http://localhost:" + port),
  );
} catch (err) {
  console.error(
    "Check your MongoDB URI, database permissions and network access.",
    err.name,
    err.code,
  );
  await client.close();
  process.exitCode = 1;
}
