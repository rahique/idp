import { connection, NextResponse } from "next/server";
import { dataSource } from "@/config/env";
import { isAdminConfigured } from "@/config/server-env";

/** GET /api/health: liveness plus which integrations are configured. Never returns secrets. */
export async function GET() {
  await connection(); // evaluate per request, not at build time
  return NextResponse.json({
    status: "ok",
    version: process.env.npm_package_version ?? "unknown",
    dataSource,
    adminConfigured: isAdminConfigured(),
  });
}
