/**
 * Modul: API: /api/health
 * Tanggung jawab: Health check infra (Docker healthcheck, load balancer).
 * Tidak pakai withErrorMapping/authz — bukan domain, endpoint publik tanpa auth.
 */

import { NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import pkg from "../../../../package.json";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", version: pkg.version });
  } catch {
    return NextResponse.json({ status: "degraded" }, { status: 503 });
  }
}
