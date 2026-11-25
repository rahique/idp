import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/require-user";
import { getPairingService } from "@/server/container";
import { errorResponse } from "@/server/http";

/**
 * DELETE /api/boxes/:boxId
 * Removes the box from the signed-in user's account and frees the device so it
 * can be paired again. Not yet tested against a real Firebase project.
 */
export async function DELETE(request: Request, ctx: RouteContext<"/api/boxes/[boxId]">) {
  try {
    const uid = await requireUser(request);
    const { boxId } = await ctx.params;
    await getPairingService().unpair(decodeURIComponent(boxId), uid);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
