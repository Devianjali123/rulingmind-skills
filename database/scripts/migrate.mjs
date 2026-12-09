#!/usr/bin/env node
// Applies database/migrations/*.sql in filename order and records each one in
// schema_migrations.
//
// Local development:   npm run db:migrate            (settings from .env.local)
//                      npm run db:migrate -- --status
// Production database: npm run db:migrate -- --env "C:\path\outside\project\production-db.env"
//   Only that file is used; you are asked to type the database name first
//   (or add --confirm=<database name>). See docs/DEPLOYMENT-VERCEL.md.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ROOT, connect } from "./_shared.mjs";

const dir = path.join(ROOT, "database", "migrations");
const statusOnly = process.argv.includes("--status");

const conn = await connect({ migrator: true, multipleStatements: true, readOnly: statusOnly });
try {
  await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version    VARCHAR(150) NOT NULL PRIMARY KEY,
    checksum   CHAR(64)     NOT NULL,
    applied_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  const [rows] = await conn.query("SELECT version, checksum FROM schema_migrations");
  const applied = new Map(rows.map((r) => [r.version, r.checksum]));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

  let ran = 0;
  for (const file of files) {
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    const checksum = crypto.createHash("sha256").update(sql).digest("hex");
    if (applied.has(file)) {
      if (applied.get(file) !== checksum) {
        console.warn(`WARNING: ${file} has changed since it was applied. Create a new migration instead of editing applied ones.`);
      }
      if (statusOnly) console.log(`applied   ${file}`);
      continue;
    }
    if (statusOnly) {
      console.log(`pending   ${file}`);
      continue;
    }
    process.stdout.write(`Applying ${file} ... `);
    // MySQL auto-commits DDL, so each file should be written to be re-runnable
    // only once; failures leave a partially applied file to fix manually.
    await conn.query(sql);
    await conn.execute("INSERT INTO schema_migrations (version, checksum) VALUES (?, ?)", [file, checksum]);
    console.log("done");
    ran++;
  }
  if (!statusOnly) console.log(ran ? `Applied ${ran} migration(s).` : "Database is up to date.");
} catch (err) {
  console.error("\nMigration failed:", err.message);
  process.exitCode = 1;
} finally {
  await conn.end();
}
