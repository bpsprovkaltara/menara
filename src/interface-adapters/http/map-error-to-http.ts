/**
 * Modul: HTTP adapter: map-error-to-http.ts
 * Tanggung jawab: Mapping error terketik (.code) → status HTTP.
 */

import { NextResponse } from "next/server";
import { AppError } from "@/application/errors/AppError";

type ErrorBody = {
  error: string;
  code: string;
  details?: unknown;
};

function toBody(error: string, code: string, details?: unknown): ErrorBody {
  return details === undefined ? { error, code } : { error, code, details };
}

/** Adapter HTTP: mapErrorToHttp. */
export function mapErrorToHttp(error: unknown): NextResponse<ErrorBody> {
  if (error instanceof AppError) {
    switch (error.code) {
      case "VALIDATION_ERROR":
        return NextResponse.json(
          toBody(error.message, error.code, error.details),
          { status: 400 },
        );
      case "AUTHENTICATION_ERROR":
        return NextResponse.json(
          toBody(error.message, error.code, error.details),
          { status: 401 },
        );
      case "AUTHORIZATION_ERROR":
        return NextResponse.json(
          toBody(error.message, error.code, error.details),
          { status: 403 },
        );
      case "NOT_FOUND":
        return NextResponse.json(
          toBody(error.message, error.code, error.details),
          { status: 404 },
        );
      case "CONFLICT":
        return NextResponse.json(
          toBody(error.message, error.code, error.details),
          { status: 409 },
        );
      default:
        return NextResponse.json(
          toBody(error.message, error.code, error.details),
          { status: 500 },
        );
    }
  }

  return NextResponse.json(
    toBody("Internal server error", "INTERNAL_SERVER_ERROR"),
    { status: 500 },
  );
}
