// Use the same local environment files as `next dev`.
require("@next/env").loadEnvConfig(process.cwd(), true);
const { MongoClient } = require("mongodb");

async function main() {
  if (!process.argv.includes("--apply")) {
    console.log(
      "Run with --apply to create only the VisitorAttribution collection and its unique index."
    );
    return;
  }
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const client = new MongoClient(process.env.DATABASE_URL, { serverSelectionTimeoutMS: 10000 });
  try {
    await client.connect();
    await client
      .db()
      .collection("VisitorAttribution")
      .createIndex(
        { date: 1, source: 1, landingPath: 1 },
        { name: "VisitorAttribution_date_source_landingPath_key", unique: true }
      );
    console.log("VisitorAttribution collection and unique index are ready.");
  } finally {
    await client.close();
  }
}
main().catch((error) => {
  console.error(
    "Visitor attribution setup failed:",
    error.codeName ?? error.code ?? "connection or configuration error"
  );
  process.exitCode = 1;
});
