import { z } from "zod";

/**
 * zod v4 probes `new Function("")` to decide whether to compile fast parsers.
 * Under this site's strict CSP (no 'unsafe-eval') that probe is blocked and the
 * browser reports a CSP violation, even though zod catches the error. Running
 * jitless skips the probe; parsing behaviour is identical.
 * Imported (for its side effect) by every schema module, so it runs before any parse.
 */
z.config({ jitless: true });
