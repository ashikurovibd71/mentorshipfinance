import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyEmployeeInviteToken } from "@/lib/auth/invite";
import { createEmployee } from "@/services/employee.service";
import { BadRequestError, handleApiError } from "@/services/errors";
import { employeeSchema } from "@/lib/validations/schemas";

const publicEnrollBodySchema = employeeSchema.extend({
  token: z.string().min(10, "Registration link token is missing or invalid"),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token") || "";
    const payload = await verifyEmployeeInviteToken(token);
    if (!payload) {
      return NextResponse.json(
        { valid: false, error: "This registration link is invalid or has expired." },
        { status: 400 }
      );
    }
    return NextResponse.json({
      valid: true,
      roleScope: payload.roleScope,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = publicEnrollBodySchema.parse(raw);

    const invite = await verifyEmployeeInviteToken(parsed.token);
    if (!invite) {
      throw new BadRequestError(
        "This registration link is invalid or has expired. Please request a new link from the admin."
      );
    }

    // Enforce invite role restriction if the admin scoped the link
    const enforcedRoleType =
      invite.roleScope === "any" ? parsed.roleType : invite.roleScope;

    const created = await createEmployee(
      {
        name: parsed.name,
        roleType: enforcedRoleType,
        designation: parsed.designation,
        department: parsed.department || null,
        email: parsed.email || null,
        phone: parsed.phone || null,
        address: parsed.address || null,
        monthlySalary: parsed.monthlySalary || "0.00",
        joiningDate: parsed.joiningDate || null,
        status: "active",
        notes: parsed.notes
          ? `${parsed.notes} (Self-enrolled via link)`
          : `Self-enrolled via registration link (invited by ${invite.invitedBy})`,
      },
      {
        userId: "",
        email: parsed.email || `self-enroll:${invite.invitedBy}`,
        name: parsed.name,
        role: "viewer",
      }
    );

    return NextResponse.json(
      {
        employee: {
          id: created.id,
          employeeCode: created.employeeCode,
          name: created.name,
          roleType: created.roleType,
          designation: created.designation,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
