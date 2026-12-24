import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { cloudinaryConfigured } from "@/lib/integrations";
import { AdminError, guardMutation } from "@/lib/admin/guard";

export const dynamic = "force-dynamic";

/**
 * Signed Cloudinary upload parameters for admin image uploads.
 * The API secret never leaves the server; the browser uploads directly to
 * Cloudinary with this short-lived signature. Unconfigured → honest 503,
 * admin falls back to pasting an image URL.
 */
export async function POST(req: Request) {
  if (!cloudinaryConfigured())
    return NextResponse.json(
      { error: "not_configured", message: "Cloudinary is not configured (CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET). Paste an image URL instead." },
      { status: 503 },
    );
  try {
    await guardMutation("menu.edit", req.headers.get("x-csrf-token") ?? "");
  } catch (err) {
    const code = err instanceof AdminError ? err.code : "forbidden";
    return NextResponse.json(
      { error: code, message: err instanceof Error ? err.message : "Forbidden" },
      { status: code === "not_configured" ? 503 : 403 },
    );
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "food-park";
  const signature = createHash("sha1")
    .update(`folder=${folder}&timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET}`)
    .digest("hex");
  return NextResponse.json({
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    timestamp, folder, signature,
  });
}
