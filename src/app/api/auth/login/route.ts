import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import type { User } from "@/entities";
import { loginSchema } from "@/lib/validations/schemas";
import {
  createSessionToken,
  setSessionCookie,
} from "@/lib/auth/session";
import { recordAuditLog } from "@/services/audit.service";
import { handleApiError } from "@/services/errors";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = loginSchema.parse(body);
    const normalizedEmail = email.toLowerCase();

    const ds = await getDataSource();
    const userRepo = ds.getRepository<User>(TABLES.User);
    const user = await userRepo.findOne({ where: { email: normalizedEmail } });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    user.lastLoginAt = new Date();
    await userRepo.save(user);

    const payload = {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    const token = await createSessionToken(payload);
    await setSessionCookie(token);

    await recordAuditLog(ds.manager, {
      actor: payload,
      action: "LOGIN",
      entityType: "User",
      entityId: user.id,
      summary: `User ${user.email} signed in`,
    });

    return NextResponse.json({ user: payload });
  } catch (error) {
    return handleApiError(error);
  }
}
