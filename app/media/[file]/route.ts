import fs from "node:fs/promises";
import path from "node:path";
import { SAFE_STORED_NAME } from "@/lib/security/upload";
import { mediaRoot } from "@/services/media";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp" };

/**
 * GET /media/<random-name> — serves uploaded images from outside /public.
 * Only server-generated file names are accepted (no path traversal), the
 * content type is fixed by extension, and the response is sandboxed.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!SAFE_STORED_NAME.test(file)) return new Response("Not found", { status: 404 });
  try {
    const data = await fs.readFile(path.join(/*turbopackIgnore: true*/ mediaRoot(), file));
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": TYPES[file.split(".").pop()!],
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Content-Disposition": "inline",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
