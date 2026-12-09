import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

/**
 * Integration tests run against the separate TEST database only
 * (TEST_DATABASE_NAME, which must end in "_test"). They never touch the
 * development database.
 */
const file = path.join(process.cwd(), ".env.local");
if (fs.existsSync(file)) {
  const parsed = parseEnv(fs.readFileSync(file, "utf8"));
  for (const [k, v] of Object.entries(parsed)) if (process.env[k] === undefined && v !== undefined) process.env[k] = v;
}
const testDb = process.env.TEST_DATABASE_NAME;
if (!testDb || !testDb.endsWith("_test")) throw new Error("Set TEST_DATABASE_NAME (ending in _test) in .env.local to run integration tests.");
process.env.DATABASE_NAME = testDb;
process.env.SMTP_HOST = "";
