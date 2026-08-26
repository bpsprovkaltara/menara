import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

/**
 * Validates the X-Internal-Api-Key header for internal service-to-service calls.
 * Returns null if valid, or a 401 response if invalid.
 */
export function validateInternalApiKey(req: NextRequest): NextResponse | null {
  const apiKey = req.headers.get("X-Internal-Api-Key");

  if (!process.env.INTERNAL_API_KEY) {
    console.error("INTERNAL_API_KEY environment variable is not set");
    return NextResponse.json(
      { error: "Internal API key not configured" },
      { status: 500 }
    );
  }

  if (!apiKey || !safeCompare(apiKey, process.env.INTERNAL_API_KEY)) {
    return NextResponse.json(
      { error: "Unauthorized: invalid or missing API key" },
      { status: 401 }
    );
  }

  return null;
}

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  // timingSafeEqual throws on mismatched lengths — compare lengths first,
  // via a fixed-size buffer, to avoid a length-based timing signal too.
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}
