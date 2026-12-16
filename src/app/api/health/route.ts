import { NextResponse } from "next/server";
import { getCredentialReadiness } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const readiness = getCredentialReadiness();

  return NextResponse.json(
    {
      status: "ok",
      service: "tokenledger",
      services: readiness,
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
