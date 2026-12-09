import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readCaCertificate, sslOptions } from "@/lib/db/ssl";
import { poolSize } from "@/lib/env";
// The command-line scripts' helpers (plain ESM, no build step).
import * as scripts from "@/database/scripts/_shared.mjs";

const PEM = "-----BEGIN CERTIFICATE-----\nMIIBfake\n-----END CERTIFICATE-----";
let tmp: string;
beforeAll(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rm-db-"));
});
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe("database TLS settings", () => {
  it("accepts the CA certificate as text, including one-line \\n form", () => {
    expect(readCaCertificate(PEM)).toBe(PEM);
    expect(readCaCertificate(PEM.replace(/\n/g, "\\n"))).toBe(PEM);
    expect(scripts.readCaCertificate(PEM.replace(/\n/g, "\\n"))).toBe(PEM);
  });
  it("still accepts a path to a .pem file", () => {
    const f = path.join(tmp, "ca.pem");
    fs.writeFileSync(f, PEM);
    expect(String(readCaCertificate(f))).toBe(PEM);
  });
  it("verifies certificates, and refuses unverified TLS in production", () => {
    expect(sslOptions("verify", PEM)).toEqual({ rejectUnauthorized: true, ca: PEM });
    expect(sslOptions("verify", "")).toEqual({ rejectUnauthorized: true });
    expect(() => sslOptions("self-signed", "", true)).toThrow(/not allowed in production/);
    expect(sslOptions("self-signed", "", false)).toEqual({ rejectUnauthorized: false });
    expect(sslOptions("off", "")).toBeUndefined();
  });
  it("keeps the connection pool small and bounded", () => {
    expect(poolSize(undefined)).toBe(5);
    expect(poolSize("3")).toBe(3);
    expect(poolSize("0")).toBe(5);
    expect(poolSize("50")).toBe(5);
    expect(poolSize("abc")).toBe(5);
  });
});

describe("database setup scripts", () => {
  const write = (name: string, body: string) => {
    const f = path.join(tmp, name);
    fs.writeFileSync(f, body);
    return f;
  };
  const PROD = "DATABASE_HOST=db.example.net\nDATABASE_NAME=rulingmind_prod\nDATABASE_USER=app\nDATABASE_PASSWORD=x\nDATABASE_SSL=true\n";

  it("reads --env in both spellings", () => {
    expect(scripts.cliOption("env", ["node", "x", "--env", "a.env"])).toBe("a.env");
    expect(scripts.cliOption("env", ["node", "x", "--env=b.env"])).toBe("b.env");
    expect(scripts.cliOption("env", ["node", "x"])).toBeNull();
  });

  it("uses only the explicit file and ignores database settings from anywhere else", () => {
    const env: Record<string, string | undefined> = { DATABASE_NAME: "rulingmind_skills", DATABASE_PASSWORD: "local-secret", DATABASE_SSL_CA: "/local/ca.pem", PATH: "keep" };
    scripts.loadExplicitEnv(write("prod.env", PROD), env);
    expect(env.DATABASE_NAME).toBe("rulingmind_prod");
    expect(env.DATABASE_HOST).toBe("db.example.net");
    expect(env.DATABASE_SSL_CA).toBeUndefined();
    expect(env.PATH).toBe("keep");
  });

  it("refuses missing values instead of falling back to .env.local", () => {
    const env: Record<string, string | undefined> = { DATABASE_HOST: "127.0.0.1" };
    expect(() => scripts.loadExplicitEnv(write("nohost.env", "DATABASE_NAME=x\nDATABASE_USER=y\nDATABASE_SSL=true\n"), env)).toThrow(
      /DATABASE_HOST must be set .* \.env\.local is never used/
    );
    expect(env.DATABASE_HOST).toBeUndefined();
  });

  it("requires verified TLS for an explicit (production) target", () => {
    expect(() => scripts.loadExplicitEnv(write("nossl.env", PROD.replace("DATABASE_SSL=true", "DATABASE_SSL=self-signed")), {})).toThrow(/DATABASE_SSL must be "true"/);
  });

  it("refuses .env.local, .env and missing files with --env", () => {
    expect(() => scripts.loadExplicitEnv(path.join(tmp, ".env.local"), {})).toThrow(/Refusing to use \.env\.local/);
    expect(() => scripts.loadExplicitEnv(path.join(tmp, ".env"), {})).toThrow(/Refusing to use \.env/);
    expect(() => scripts.loadExplicitEnv(path.join(tmp, "missing.env"), {})).toThrow(/not found/);
    expect(() => scripts.loadExplicitEnv("", {})).toThrow(/needs a file path/);
  });

  it("asks for confirmation for any explicit or non-local target", () => {
    const local = scripts.describeTarget({ DATABASE_HOST: "127.0.0.1", DATABASE_NAME: "rulingmind_skills_test" });
    const remote = scripts.describeTarget({ DATABASE_HOST: "db.example.net", DATABASE_NAME: "p", DATABASE_SSL: "true" });
    expect(scripts.needsConfirmation(local, false)).toBe(false);
    expect(scripts.needsConfirmation(local, true)).toBe(true);
    expect(scripts.needsConfirmation(remote, false)).toBe(true);
    expect(remote.tls).toBe("verified");
  });

  it("uses the migration account for schema changes when configured", () => {
    const env = { DATABASE_USER: "app", MIGRATION_DATABASE_USER: "migrator" };
    expect(scripts.describeTarget(env, { migrator: true }).user).toBe("migrator");
    expect(scripts.describeTarget(env).user).toBe("app");
  });
});
