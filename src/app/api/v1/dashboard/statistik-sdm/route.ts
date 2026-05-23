import { NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth";
import { prisma } from "@/infrastructure/database/prisma/client";
import { RingkasanStatistikSDM } from "@/core/use-cases/dashboard/RingkasanStatistikSDM";

export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const useCase = new RingkasanStatistikSDM(prisma);
  const data = await useCase.execute();

  return NextResponse.json({ success: true, data });
}
