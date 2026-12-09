#!/usr/bin/env node
// Runs every database/seeds/*.sql file. Seeds are idempotent reference data
// (roles, permissions, setting keys, page records) — never business content.
// Production: add --env "<settings file>" (see docs/DEPLOYMENT-VERCEL.md).
import fs from "node:fs";
import path from "node:path";
import { ROOT, connect } from "./_shared.mjs";

const dir = path.join(ROOT, "database", "seeds");
const conn = await connect({ migrator: true, multipleStatements: true });
try {
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    process.stdout.write(`Seeding ${file} ... `);
    await conn.query(fs.readFileSync(path.join(dir, file), "utf8"));
    console.log("done");
  }
} catch (err) {
  console.error("\nSeeding failed:", err.message);
  process.exitCode = 1;
} finally {
  await conn.end();
}
