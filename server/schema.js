export const stages = [
  "Applied",
  "Screening",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
];
const string = { bsonType: "string" };
const id = { bsonType: "objectId" };
const date = { bsonType: "date" };
function schema(properties) {
  return {
    $jsonSchema: {
      bsonType: "object",
      required: Object.keys(properties),
      properties,
    },
  };
}
const validators = {
  users: schema({ name: string, email: string, salt: string, hash: string }),
  sessions: schema({ token: string, userId: id, expires: date }),
  applications: schema({
    userId: id,
    company: string,
    role: string,
    location: string,
    link: string,
    notes: string,
    stage: { enum: stages },
    applied: string,
    action: string,
    due: string,
    key: string,
    archived: { bsonType: "bool" },
    version: { bsonType: "int" },
    updatedAt: date,
    history: {
      bsonType: "array",
      items: schema({ at: date, event: string }).$jsonSchema,
    },
  }),
};
export async function setup(db) {
  const names = (await db.listCollections().toArray()).map((c) => c.name);
  for (const [name, validator] of Object.entries(validators)) {
    if (!names.includes(name)) await db.createCollection(name, { validator });
  }
  await db.collection("users").createIndex({ email: 1 }, { unique: true });
  const sessions = db.collection("sessions");
  await sessions.createIndex({ token: 1 }, { unique: true });
  await sessions.createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
  const jobs = db.collection("applications");
  await jobs.createIndex(
    { userId: 1, key: 1 },
    { unique: true, partialFilterExpression: { archived: false } },
  );
  await jobs.createIndex({ userId: 1, archived: 1, applied: -1 });
  await jobs.createIndex({ userId: 1, archived: 1, due: 1 });
}
