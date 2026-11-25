import "server-only";
import { NextResponse } from "next/server";
import { AppError, HTTP_STATUS_BY_CODE } from "@/core/errors/app-error";

/** Maps thrown errors to JSON responses without leaking internals. */
export function errorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: HTTP_STATUS_BY_CODE[error.code] });
  }
  console.error(error);
  return NextResponse.json({ error: { code: "INTERNAL", message: "Something went wrong." } }, { status: 500 });
}
