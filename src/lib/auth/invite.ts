import { SignJWT, jwtVerify } from "jose";

export type InviteRoleScope = "any" | "teacher" | "staff";

export interface EmployeeInvitePayload {
  purpose: "employee_enrollment";
  roleScope: InviteRoleScope;
  invitedBy: string;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "AUTH_SECRET environment variable must be configured with at least 16 characters in production."
      );
    }
    return new TextEncoder().encode(
      "dev-only-mentorship-finance-secret-key-change-me"
    );
  }
  return new TextEncoder().encode(secret);
}

export async function createEmployeeInviteToken(params: {
  roleScope: InviteRoleScope;
  expiresInDays: number;
  invitedBy: string;
}): Promise<{ token: string; expiresAt: string }> {
  const days = Math.min(Math.max(params.expiresInDays, 1), 365);
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  const token = await new SignJWT({
    purpose: "employee_enrollment",
    roleScope: params.roleScope,
    invitedBy: params.invitedBy,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${days}d`)
    .sign(getSecretKey());

  return { token, expiresAt: expiresAt.toISOString() };
}

export async function verifyEmployeeInviteToken(
  token: string
): Promise<EmployeeInvitePayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      payload.purpose !== "employee_enrollment" ||
      typeof payload.roleScope !== "string" ||
      typeof payload.invitedBy !== "string"
    ) {
      return null;
    }
    const roleScope = payload.roleScope as InviteRoleScope;
    if (!["any", "teacher", "staff"].includes(roleScope)) {
      return null;
    }
    return {
      purpose: "employee_enrollment",
      roleScope,
      invitedBy: payload.invitedBy,
    };
  } catch {
    return null;
  }
}

export interface StudentInvitePayload {
  purpose: "student_registration";
  defaultBookId?: string;
  invitedBy: string;
}

export async function createStudentInviteToken(params: {
  defaultBookId?: string | null;
  expiresInDays: number;
  invitedBy: string;
}): Promise<{ token: string; expiresAt: string }> {
  const days = Math.min(Math.max(params.expiresInDays, 1), 365);
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  const token = await new SignJWT({
    purpose: "student_registration",
    ...(params.defaultBookId ? { defaultBookId: params.defaultBookId } : {}),
    invitedBy: params.invitedBy,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${days}d`)
    .sign(getSecretKey());

  return { token, expiresAt: expiresAt.toISOString() };
}

export async function verifyStudentInviteToken(
  token: string
): Promise<StudentInvitePayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      payload.purpose !== "student_registration" ||
      typeof payload.invitedBy !== "string"
    ) {
      return null;
    }
    return {
      purpose: "student_registration",
      defaultBookId:
        typeof payload.defaultBookId === "string" && payload.defaultBookId
          ? payload.defaultBookId
          : undefined,
      invitedBy: payload.invitedBy,
    };
  } catch {
    return null;
  }
}
