import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Internal API routes: validate X-Internal-Api-Key
  if (pathname.startsWith("/api/internal")) {
    const apiKey = req.headers.get("X-Internal-Api-Key");

    if (!process.env.INTERNAL_API_KEY) {
      return NextResponse.json(
        { error: "Internal API key not configured" },
        { status: 500 }
      );
    }

    if (!apiKey || apiKey !== process.env.INTERNAL_API_KEY) {
      return NextResponse.json(
        { error: "Unauthorized: invalid or missing API key" },
        { status: 401 }
      );
    }

    return NextResponse.next();
  }

  // V1 API routes and dashboard: require NextAuth session
  if (pathname.startsWith("/api/v1") || pathname.startsWith("/dashboard")) {
    const session = await auth();

    if (!session) {
      if (pathname.startsWith("/api/v1")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/api/v1/:path*", "/api/internal/:path*"],
};
