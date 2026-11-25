import { NextResponse } from "next/server";
import { AppError } from "@/core/errors/app-error";
import { pairBoxRequestSchema } from "@/features/boxes/schemas/box-schemas";
import { requireUser } from "@/server/auth/require-user";
import { getPairingService } from "@/server/container";
import { errorResponse } from "@/server/http";

/**
 * POST /api/boxes/pair  { code: "FRIDGE-A1B2-7K9P2Q", name?: "Medicine Fridge", shelves?: [Shelf] }
 * Claims the box for the signed-in user and creates its configuration,
 * including the shelf set up while connecting.
 * Not yet tested against a real Firebase project (see decision.md).
 */
export async function POST(request: Request) {
  try {
    const uid = await requireUser(request);
    const body = pairBoxRequestSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) throw new AppError("VALIDATION", body.error.issues[0]?.message ?? "Invalid request.");

    const result = await getPairingService().pair(body.data.code, uid, {
      name: body.data.name,
      shelves: body.data.shelves,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
