import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { UnauthorizedError } from "@/lib/auth/session";

export class AppError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = "BAD_REQUEST") {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class BadRequestError extends AppError {
  constructor(message: string) {
    super(message, 400, "BAD_REQUEST");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, "CONFLICT");
  }
}

export class InsufficientBalanceError extends AppError {
  constructor(accountName: string, available: string, required: string) {
    super(
      `Insufficient balance in "${accountName}". Available: ${available}, Required: ${required}.`,
      400,
      "INSUFFICIENT_BALANCE"
    );
  }
}

export function handleApiError(error: unknown) {
  if (error instanceof UnauthorizedError) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }
  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message || "Validation failed",
        issues: error.issues,
      },
      { status: 400 }
    );
  }
  if (error instanceof AppError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode }
    );
  }

  // PostgreSQL unique violation
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "23505"
  ) {
    return NextResponse.json(
      { error: "A record with this unique identifier or reference number already exists." },
      { status: 409 }
    );
  }

  console.error("API error:", error);
  const message =
    error instanceof Error ? error.message : "An unexpected server error occurred";
  return NextResponse.json({ error: message }, { status: 500 });
}
