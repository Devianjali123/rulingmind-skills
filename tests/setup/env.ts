// Deterministic, test-only secrets (never used outside the test run).
process.env.IP_HASH_SECRET ||= "test-only-ip-hash-secret";
process.env.APP_ENCRYPTION_KEY ||= Buffer.alloc(32, 7).toString("base64");
process.env.NEXT_PUBLIC_SITE_URL ||= "http://localhost:3000";
