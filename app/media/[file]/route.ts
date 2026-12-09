import { SAFE_STORED_NAME } from "@/lib/security/upload";
import { mediaStore, type MediaStore } from "@/lib/storage/media-store";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp" };

/**
 * GET /media/<random-name> — serves uploaded images from outside /public
 * (a folder on disk in local development, a private Vercel Blob store in
 * production). Only server-generated file names are accepted (no path
 * traversal), the content type is fixed by extension, and the response is
 * sandboxed.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!SAFE_STORED_NAME.test(file)) return new Response("Not found", { status: 404 });
  let data: Awaited<ReturnType<MediaStore["read"]>>;
  try {
    data = await mediaStore().read(file);
  } catch (err) {
    console.error("[media] could not read", file, err);
    return new Response("Not found", { status: 404 });
  }
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(data, {
    headers: {
      "Content-Type": TYPES[file.split(".").pop()!],
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Disposition": "inline",
    },
  });
}
