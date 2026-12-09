#!/usr/bin/env node
// Safe initial Super Admin bootstrap.
// - Interactive: prompts for email, name and a password (hidden, entered twice).
// - Refuses to run if an active Super Admin already exists (add further
//   administrators from /admin/users instead).
// - Non-interactive (CI/tests): pipe lines on stdin: email, name, password and,
//   optionally, the confirmation (defaults to the password).
// No default password exists anywhere in the codebase.
// Production: add --env "<settings file>" (see docs/DEPLOYMENT-VERCEL.md). The
// target database is shown and confirmed before any question is asked.
import { connect, hashPassword, passwordProblems } from "./_shared.mjs";
import { createPrompter, PromptCancelled } from "./_prompt.mjs";

// Decide (and confirm) the target database first, before asking for a password.
const conn = await connect();

async function readAnswers() {
  const prompt = createPrompter();
  try {
    const email = await prompt.ask("Super Admin email: ");
    const name = await prompt.ask("Full name: ");
    const password = await prompt.ask("Password (min 12 chars, hidden): ", { hidden: true });
    const confirm = await prompt.ask("Confirm password: ", { hidden: true });
    return { email, name, password, confirm: confirm ?? password };
  } finally {
    prompt.close();
  }
}

let answers;
try {
  answers = await readAnswers();
} catch (err) {
  if (err instanceof PromptCancelled) {
    console.error("Cancelled. Nothing was saved.");
    await conn.end();
    process.exit(130);
  }
  throw err;
}
const { email: rawEmail, name: rawName, password, confirm } = answers;
const email = (rawEmail || "").trim().toLowerCase();
const name = (rawName || "").trim();

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
  console.error("Invalid email address.");
  process.exit(1);
}
if (!name || name.length > 120) {
  console.error("Name is required (max 120 characters).");
  process.exit(1);
}
if (password !== confirm) {
  console.error("Passwords do not match.");
  process.exit(1);
}
const problems = passwordProblems(password || "", email);
if (problems.length) {
  console.error(`Password ${problems.join(", ")}.`);
  process.exit(1);
}

try {
  const [[existing]] = await conn.query(
    `SELECT COUNT(*) AS n FROM admin_users u
       JOIN admin_user_roles ur ON ur.admin_user_id = u.id
       JOIN roles r ON r.id = ur.role_id
     WHERE r.slug = 'super_admin' AND u.status = 'active'`
  );
  if (existing.n > 0) {
    console.error("An active Super Admin already exists. Create further administrators from /admin/users.");
    process.exit(1);
  }
  const [[role]] = await conn.query("SELECT id FROM roles WHERE slug = 'super_admin'");
  if (!role) {
    console.error("Roles are missing. Run `npm run db:seed` first.");
    process.exit(1);
  }
  const [dup] = await conn.execute("SELECT id FROM admin_users WHERE email = ?", [email]);
  if (dup.length) {
    console.error("An administrator with that email already exists.");
    process.exit(1);
  }

  await conn.beginTransaction();
  const [res] = await conn.execute(
    `INSERT INTO admin_users (email, name, password_hash, status, password_changed_at)
     VALUES (?, ?, ?, 'active', UTC_TIMESTAMP())`,
    [email, name, hashPassword(password)]
  );
  await conn.execute("INSERT INTO admin_user_roles (admin_user_id, role_id) VALUES (?, ?)", [res.insertId, role.id]);
  await conn.execute(
    `INSERT INTO admin_activity_logs (admin_user_id, action, entity_type, entity_id, summary)
     VALUES (?, 'admin.bootstrap', 'admin_user', ?, 'Initial Super Admin created from the command line')`,
    [res.insertId, String(res.insertId)]
  );
  await conn.commit();
  console.log(`Super Admin created for ${email}. Sign in at /admin/login and enable MFA under My Account.`);
} catch (err) {
  await conn.rollback().catch(() => {});
  console.error("Failed:", err.message);
  process.exitCode = 1;
} finally {
  await conn.end();
}
