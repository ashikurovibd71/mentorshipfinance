import { describe, expect, it } from "vitest";
import {
  createEmployeeInviteToken,
  createStudentInviteToken,
  verifyEmployeeInviteToken,
  verifyStudentInviteToken,
} from "@/lib/auth/invite";

describe("Employee enrollment invite tokens", () => {
  it("creates and verifies a valid teacher invite token", async () => {
    const { token, expiresAt } = await createEmployeeInviteToken({
      roleScope: "teacher",
      expiresInDays: 30,
      invitedBy: "zanna@gmail.com",
    });

    expect(token.length).toBeGreaterThan(20);
    expect(new Date(expiresAt).getTime()).toBeGreaterThan(Date.now());

    const payload = await verifyEmployeeInviteToken(token);
    expect(payload).toEqual({
      purpose: "employee_enrollment",
      roleScope: "teacher",
      invitedBy: "zanna@gmail.com",
    });
  });

  it("rejects tampered or malformed invite tokens", async () => {
    expect(await verifyEmployeeInviteToken("invalid.token.value")).toBeNull();
    const { token } = await createEmployeeInviteToken({
      roleScope: "any",
      expiresInDays: 7,
      invitedBy: "admin@mentorship.edu",
    });
    const tampered = `${token.slice(0, -4)}xxxx`;
    expect(await verifyEmployeeInviteToken(tampered)).toBeNull();
  });
});

describe("Student registration invite tokens", () => {
  it("creates and verifies a student registration token with defaultBookId", async () => {
    const bookId = "11111111-1111-4111-8111-111111111111";
    const { token, expiresAt } = await createStudentInviteToken({
      defaultBookId: bookId,
      expiresInDays: 14,
      invitedBy: "admin@mentorship.edu",
    });

    expect(token.length).toBeGreaterThan(20);
    expect(new Date(expiresAt).getTime()).toBeGreaterThan(Date.now());

    const payload = await verifyStudentInviteToken(token);
    expect(payload).toEqual({
      purpose: "student_registration",
      defaultBookId: bookId,
      invitedBy: "admin@mentorship.edu",
    });
    expect(await verifyEmployeeInviteToken(token)).toBeNull();
  });

  it("rejects employee tokens for student registration", async () => {
    const { token } = await createEmployeeInviteToken({
      roleScope: "any",
      expiresInDays: 7,
      invitedBy: "admin@mentorship.edu",
    });
    expect(await verifyStudentInviteToken(token)).toBeNull();
  });
});
