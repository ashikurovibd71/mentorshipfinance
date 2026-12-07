import { cache } from "react";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import type {
  AuditLog,
  CompanySetting,
  TransactionCategory,
  User,
  CategoryType,
} from "@/entities";
import type { SessionPayload } from "@/lib/auth/session";
import {
  categorySchema,
  changePasswordSchema,
  createUserSchema,
  settingsSchema,
} from "@/lib/validations/schemas";
import { recordAuditLog } from "./audit.service";
import { BadRequestError, ConflictError, NotFoundError } from "./errors";

export function sanitizeSettingsForClient(settings: CompanySetting) {
  return {
    id: settings.id,
    companyName: settings.companyName,
    tagline: settings.tagline,
    currencySymbol: settings.currencySymbol,
    currencyCode: settings.currencyCode,
    address: settings.address,
    phone: settings.phone,
    email: settings.email,
    preventNegativeBalance: settings.preventNegativeBalance,
    fiscalYearStartMonth: settings.fiscalYearStartMonth,
    smtpEnabled: settings.smtpEnabled,
    smtpHost: settings.smtpHost || process.env.SMTP_HOST || "smtp.gmail.com",
    smtpPort: settings.smtpPort || Number(process.env.SMTP_PORT || 465),
    smtpUser: settings.smtpUser || process.env.SMTP_USER || "",
    smtpFromName:
      settings.smtpFromName ||
      process.env.SMTP_FROM_NAME ||
      settings.companyName,
    smtpPass: "",
    hasSmtpPass: Boolean(settings.smtpPass || process.env.SMTP_PASS),
    backupEnabled: settings.backupEnabled ?? true,
    backupEmail:
      settings.backupEmail || settings.smtpUser || settings.email || "",
    lastBackupAt: settings.lastBackupAt ?? null,
    updatedAt: settings.updatedAt,
  };
}

const SETTINGS_CACHE_TTL_MS = 30_000;
const globalCache = globalThis as unknown as {
  __mfSettingsCache?: { data: CompanySetting; expiresAt: number };
  __mfCategoriesCache?: { data: TransactionCategory[]; expiresAt: number };
};

export function invalidateSettingsCache() {
  globalCache.__mfSettingsCache = undefined;
}

export function invalidateCategoriesCache() {
  globalCache.__mfCategoriesCache = undefined;
}

export const getCompanySettings = cache(async () => {
  const cached = globalCache.__mfSettingsCache;
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const ds = await getDataSource();
  const repo = ds.getRepository<CompanySetting>(TABLES.CompanySetting);
  let settings = await repo.findOne({ where: {} });
  if (!settings) {
    settings = await repo.save(
      repo.create({
        companyName: "Mentorship Finance",
        tagline: "EdTech Accounting & Financial Management",
        currencySymbol: "৳",
        currencyCode: "BDT",
        preventNegativeBalance: true,
        fiscalYearStartMonth: 1,
        smtpEnabled: true,
        smtpHost: process.env.SMTP_HOST || "smtp.gmail.com",
        smtpPort: Number(process.env.SMTP_PORT || 465),
        smtpUser: process.env.SMTP_USER || "nexoviasoftinfo@gmail.com",
        smtpPass: (process.env.SMTP_PASS || "").replace(/\s+/g, "") || null,
        smtpFromName: process.env.SMTP_FROM_NAME || "Mentorship Finance",
      })
    );
  }
  globalCache.__mfSettingsCache = {
    data: settings,
    expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS,
  };
  return settings;
});

export async function updateCompanySettings(
  rawInput: z.input<typeof settingsSchema>,
  actor: SessionPayload
) {
  const input = settingsSchema.parse(rawInput);
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<CompanySetting>(TABLES.CompanySetting);
    let settings = await repo.findOne({ where: {} });
    if (!settings) {
      settings = repo.create({});
    }

    settings.companyName = input.companyName;
    settings.tagline = input.tagline;
    settings.currencySymbol = input.currencySymbol;
    settings.currencyCode = input.currencyCode;
    settings.address = input.address || null;
    settings.phone = input.phone || null;
    settings.email = input.email || null;
    settings.preventNegativeBalance = input.preventNegativeBalance;
    settings.fiscalYearStartMonth = input.fiscalYearStartMonth;

    if (typeof input.smtpEnabled === "boolean") {
      settings.smtpEnabled = input.smtpEnabled;
    }
    if (input.smtpHost !== undefined) {
      settings.smtpHost = input.smtpHost || "smtp.gmail.com";
    }
    if (input.smtpPort !== undefined) {
      settings.smtpPort = input.smtpPort || 465;
    }
    if (input.smtpUser !== undefined) {
      settings.smtpUser = input.smtpUser ? input.smtpUser.toLowerCase() : null;
    }
    if (input.smtpPass && input.smtpPass.trim().length > 0) {
      // Strip whitespace from Gmail 16-character App Passwords
      settings.smtpPass = input.smtpPass.replace(/\s+/g, "");
    }
    if (input.smtpFromName !== undefined) {
      settings.smtpFromName = input.smtpFromName || settings.companyName;
    }
    if (typeof input.backupEnabled === "boolean") {
      settings.backupEnabled = input.backupEnabled;
    }
    if (input.backupEmail !== undefined) {
      settings.backupEmail = input.backupEmail
        ? input.backupEmail.toLowerCase()
        : null;
    }

    const saved = await repo.save(settings);
    invalidateSettingsCache();

    await recordAuditLog(manager, {
      actor,
      action: "SETTINGS",
      entityType: "CompanySetting",
      entityId: saved.id,
      summary: `Updated organization & SMTP settings (${saved.companyName})`,
    });

    return saved;
  });
}

export const listCategories = cache(async (type?: CategoryType) => {
  const cached = globalCache.__mfCategoriesCache;
  let allActive: TransactionCategory[];

  if (cached && cached.expiresAt > Date.now()) {
    allActive = cached.data;
  } else {
    const ds = await getDataSource();
    allActive = await ds
      .getRepository<TransactionCategory>(TABLES.TransactionCategory)
      .createQueryBuilder("cat")
      .where("cat.isActive = true")
      .orderBy("cat.type", "ASC")
      .addOrderBy("cat.code", "ASC", "NULLS LAST")
      .addOrderBy("cat.name", "ASC")
      .getMany();
    globalCache.__mfCategoriesCache = {
      data: allActive,
      expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS,
    };
  }

  return type ? allActive.filter((c) => c.type === type) : allActive;
});

export async function createCategory(
  rawInput: z.input<typeof categorySchema>,
  actor: SessionPayload
) {
  const input = categorySchema.parse(rawInput);
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<TransactionCategory>(TABLES.TransactionCategory);
    const exists = await repo
      .createQueryBuilder("cat")
      .where("LOWER(cat.name) = LOWER(:name)", { name: input.name })
      .andWhere("cat.type = :type", { type: input.type })
      .getOne();

    if (exists) {
      if (exists.isActive) {
        throw new ConflictError(
          `Category "${input.name}" already exists for ${input.type}`
        );
      }

      exists.isActive = true;
      if (input.code && !exists.code) {
        exists.code = input.code;
      }
      if (input.description) {
        exists.description = input.description;
      }
      const reactivated = await repo.save(exists);
      invalidateCategoriesCache();

      await recordAuditLog(manager, {
        actor,
        action: "CREATE",
        entityType: "TransactionCategory",
        entityId: reactivated.id,
        summary: `Reactivated ${input.type} category "${reactivated.name}"`,
      });

      return reactivated;
    }

    const created = await repo.save(
      repo.create({
        code: input.code || null,
        name: input.name,
        type: input.type,
        description: input.description || null,
        color: input.color,
        isSystem: false,
        isActive: true,
      })
    );
    invalidateCategoriesCache();

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "TransactionCategory",
      entityId: created.id,
      summary: `Created ${input.type} category "${input.name}"`,
    });

    return created;
  });
}

export async function updateCategory(
  id: string,
  rawInput: z.input<typeof categorySchema>,
  actor: SessionPayload
) {
  const input = categorySchema.parse(rawInput);
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<TransactionCategory>(TABLES.TransactionCategory);
    const existing = await repo.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundError("Category not found");
    }

    existing.code = input.code || null;
    existing.name = input.name;
    existing.type = input.type;
    existing.description = input.description || null;
    existing.color = input.color;
    const saved = await repo.save(existing);
    invalidateCategoriesCache();

    await recordAuditLog(manager, {
      actor,
      action: "UPDATE",
      entityType: "TransactionCategory",
      entityId: saved.id,
      summary: `Updated category "${saved.name}"`,
    });

    return saved;
  });
}

export async function deleteCategory(id: string, actor: SessionPayload) {
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<TransactionCategory>(TABLES.TransactionCategory);
    const existing = await repo.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundError("Category not found");
    }

    existing.isActive = false;
    await repo.save(existing);
    invalidateCategoriesCache();

    await recordAuditLog(manager, {
      actor,
      action: "DELETE",
      entityType: "TransactionCategory",
      entityId: existing.id,
      summary: `Deactivated category "${existing.name}"`,
    });

    return { success: true };
  });
}

export async function listUsers() {
  const ds = await getDataSource();
  return ds
    .getRepository<User>(TABLES.User)
    .createQueryBuilder("u")
    .select([
      "u.id",
      "u.name",
      "u.email",
      "u.role",
      "u.isActive",
      "u.lastLoginAt",
      "u.createdAt",
    ])
    .orderBy("u.createdAt", "ASC")
    .getMany();
}

export async function createUserAccount(
  rawInput: z.input<typeof createUserSchema>,
  actor: SessionPayload
) {
  const input = createUserSchema.parse(rawInput);
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<User>(TABLES.User);
    const email = input.email.toLowerCase();
    const exists = await repo.findOne({ where: { email } });
    if (exists) {
      throw new ConflictError("A user with this email already exists");
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await repo.save(
      repo.create({
        name: input.name,
        email,
        passwordHash,
        role: input.role,
        isActive: true,
      })
    );

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "User",
      entityId: user.id,
      summary: `Added ${input.role} user "${user.email}"`,
    });

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };
  });
}

export async function changeOwnPassword(
  rawInput: z.input<typeof changePasswordSchema>,
  actor: SessionPayload
) {
  const input = changePasswordSchema.parse(rawInput);
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<User>(TABLES.User);
    const user = await repo.findOne({ where: { id: actor.userId } });
    if (!user) {
      throw new NotFoundError("User account not found");
    }
    const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new BadRequestError("Current password is incorrect");
    }
    user.passwordHash = await bcrypt.hash(input.newPassword, 12);
    await repo.save(user);

    await recordAuditLog(manager, {
      actor,
      action: "SETTINGS",
      entityType: "User",
      entityId: user.id,
      summary: `Changed password for ${user.email}`,
    });

    return { success: true };
  });
}

export async function updateUserAccount(
  id: string,
  input: { name?: string; role?: "admin" | "accountant" | "viewer"; isActive?: boolean },
  actor: SessionPayload
) {
  const ds = await getDataSource();
  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<User>(TABLES.User);
    const user = await repo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundError("User not found");
    }
    if (user.id === actor.userId && input.isActive === false) {
      throw new BadRequestError("You cannot deactivate your own active account");
    }
    if (input.name?.trim()) user.name = input.name.trim();
    if (input.role) user.role = input.role;
    if (typeof input.isActive === "boolean") user.isActive = input.isActive;

    const saved = await repo.save(user);
    await recordAuditLog(manager, {
      actor,
      action: "UPDATE",
      entityType: "User",
      entityId: saved.id,
      summary: `Updated user ${saved.email} (${saved.role}, active=${saved.isActive})`,
    });
    return {
      id: saved.id,
      name: saved.name,
      email: saved.email,
      role: saved.role,
      isActive: saved.isActive,
    };
  });
}

export async function deleteUserAccount(id: string, actor: SessionPayload) {
  if (id === actor.userId) {
    throw new BadRequestError("You cannot delete your own active account");
  }
  const ds = await getDataSource();
  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<User>(TABLES.User);
    const user = await repo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundError("User not found");
    }
    await repo.remove(user);
    await recordAuditLog(manager, {
      actor,
      action: "DELETE",
      entityType: "User",
      entityId: id,
      summary: `Deleted user ${user.email}`,
    });
    return { success: true };
  });
}

export async function listRecentAuditLogs(limit = 50) {
  const ds = await getDataSource();
  return ds.getRepository<AuditLog>(TABLES.AuditLog).find({
    order: { createdAt: "DESC" },
    take: limit,
  });
}
