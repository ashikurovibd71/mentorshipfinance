import crypto from "node:crypto";
import { In } from "typeorm";
import { z } from "zod";
import { getDataSource } from "@/lib/database/data-source";
import { TABLES } from "@/lib/database/tables";
import type {
  Attachment,
  Book,
  BookScanLog,
  Delivery,
  DeliveryStatus,
  PaymentMethod,
  Student,
  Transaction,
  TransactionCategory,
  TransactionLineItem,
} from "@/entities";
import type { SessionPayload } from "@/lib/auth/session";
import {
  matchBookBarcode,
  normalizeBdPhone,
  normalizeCode,
} from "@/lib/books/label-matcher";
import { computeNextSerialCode } from "@/lib/books/serial-generator";
import {
  resolveDispatchReportRange,
  toDhakaDateKey,
} from "@/lib/books/dispatch-report";
import {
  resolveDeliveryEarningCents,
  summarizeCourierEarnings,
  type CourierEarningsSummary,
} from "@/lib/books/earnings";
import { fromCents } from "@/lib/money";
import { generateReferenceNumber } from "@/lib/reference";
import {
  checkCourierStatus,
  dispatchToCourier,
} from "@/lib/courier/providers";
import type { CourierProviderId } from "@/lib/courier/types";
import {
  bookSchema,
  bulkStudentsSchema,
  publicStudentRegisterSchema,
  scanBarcodeSchema,
  studentSchema,
} from "@/lib/validations/schemas";
import {
  sendStudentDeliveryNotificationEmail,
  type EmailSendResult,
} from "@/lib/email/mailer";
import { applyBalanceDeltas, computeTransactionDeltas } from "./accounting.core";
import { prepareAttachmentRecord } from "./attachment.service";
import { recordAuditLog } from "./audit.service";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "./errors";
import { getCompanySettings } from "./settings.service";

function generateDeliveryInvoiceNo(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `DLV-${y}${m}${day}-${rand}`;
}

export async function listBooks(search?: string) {
  const ds = await getDataSource();
  const qb = ds
    .getRepository<Book>(TABLES.Book)
    .createQueryBuilder("b")
    .orderBy("b.createdAt", "DESC");

  if (search?.trim()) {
    const q = `%${search.trim()}%`;
    qb.where("(b.labelCode ILIKE :q OR b.title ILIKE :q OR b.subject ILIKE :q)", {
      q,
    });
  }

  const books = await qb.getMany();

  const pendingCountsRaw = await ds
    .getRepository<Student>(TABLES.Student)
    .createQueryBuilder("s")
    .select("LOWER(s.bookLabel)", "labelKey")
    .addSelect("COUNT(*)", "cnt")
    .where("s.dispatchStatus = :status", { status: "pending" })
    .groupBy("LOWER(s.bookLabel)")
    .getRawMany<{ labelKey: string; cnt: string }>();

  const pendingMap = new Map<string, number>();
  for (const row of pendingCountsRaw) {
    pendingMap.set(row.labelKey, Number(row.cnt || 0));
  }

  return books.map((book) => ({
    ...book,
    pendingStudentsCount: pendingMap.get(book.labelCode.toLowerCase()) ?? 0,
  }));
}

export async function createBook(
  rawInput: z.input<typeof bookSchema>,
  actor: SessionPayload
) {
  const input = bookSchema.parse(rawInput);
  const preparedImage = input.imageUpload
    ? await prepareAttachmentRecord(input.imageUpload)
    : null;
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<Book>(TABLES.Book);
    const attRepo = manager.getRepository<Attachment>(TABLES.Attachment);

    let labelCode = input.labelCode ? normalizeCode(input.labelCode) : "";
    if (!labelCode) {
      const allBooks = await repo.find({ select: { labelCode: true } });
      const bkNums = allBooks
        .map((b) => b.labelCode.match(/^BK-(\d+)$/i))
        .filter((m): m is RegExpMatchArray => Boolean(m))
        .map((m) => Number.parseInt(m[1], 10));
      const nextNum =
        (bkNums.length > 0 ? Math.max(...bkNums) : allBooks.length) + 1;
      labelCode = `BK-${String(nextNum).padStart(4, "0")}`;
    } else if (labelCode.length < 2) {
      throw new BadRequestError("Book label code must be at least 2 characters");
    }

    const existing = await repo
      .createQueryBuilder("b")
      .where("LOWER(b.labelCode) = LOWER(:labelCode)", { labelCode })
      .getOne();

    if (existing) {
      throw new ConflictError(`Book label "${labelCode}" already exists`);
    }

    const created = await repo.save(
      repo.create({
        labelCode,
        title: input.title,
        author: input.author?.trim() || null,
        subject: input.subject?.trim() || null,
        weightKg: Number(input.weightKg).toFixed(2),
        unitPrice: Number(input.unitPrice || "0").toFixed(2),
        imageUrl: input.imageUrl?.trim() || null,
        notes: input.notes?.trim() || null,
        isActive: input.isActive,
        totalReceived: 0,
        availableStock: 0,
        dispatchedCount: 0,
      })
    );

    if (preparedImage) {
      const savedAtt = await attRepo.save(
        attRepo.create({
          ...preparedImage,
          entityType: "book",
          entityId: created.id,
          uploadedById: actor.userId,
        })
      );
      created.imageUrl = preparedImage.url || `/api/attachments/${savedAtt.id}`;
      await repo.save(created);
    }

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "Book",
      entityId: created.id,
      summary: `Registered book "${created.title}" (${created.labelCode})`,
    });

    return created;
  });
}

export async function updateBook(
  id: string,
  rawInput: z.input<typeof bookSchema>,
  actor: SessionPayload
) {
  const input = bookSchema.parse(rawInput);
  const labelCode = normalizeCode(input.labelCode);
  const preparedImage = input.imageUpload
    ? await prepareAttachmentRecord(input.imageUpload)
    : null;
  const ds = await getDataSource();

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<Book>(TABLES.Book);
    const attRepo = manager.getRepository<Attachment>(TABLES.Attachment);
    const book = await repo.findOne({ where: { id } });
    if (!book) throw new NotFoundError("Book not found");

    if (book.labelCode.toLowerCase() !== labelCode.toLowerCase()) {
      const dup = await repo
        .createQueryBuilder("b")
        .where("LOWER(b.labelCode) = LOWER(:labelCode) AND b.id <> :id", {
          labelCode,
          id,
        })
        .getOne();
      if (dup) {
        throw new ConflictError(`Book label "${labelCode}" is already in use`);
      }
      book.labelCode = labelCode;
    }

    book.title = input.title;
    book.author = input.author?.trim() || null;
    book.subject = input.subject?.trim() || null;
    book.weightKg = Number(input.weightKg).toFixed(2);
    book.unitPrice = Number(input.unitPrice || "0").toFixed(2);
    book.notes = input.notes?.trim() || null;
    book.isActive = input.isActive;

    if (input.removeImage) {
      await attRepo.delete({ entityType: "book", entityId: book.id });
      book.imageUrl = null;
    }

    if (preparedImage) {
      await attRepo.delete({ entityType: "book", entityId: book.id });
      const savedAtt = await attRepo.save(
        attRepo.create({
          ...preparedImage,
          entityType: "book",
          entityId: book.id,
          uploadedById: actor.userId,
        })
      );
      book.imageUrl = preparedImage.url || `/api/attachments/${savedAtt.id}`;
    } else if (input.imageUrl !== undefined && !input.removeImage) {
      const trimmedUrl = input.imageUrl?.trim() || null;
      if (trimmedUrl !== book.imageUrl) {
        book.imageUrl = trimmedUrl;
      }
    }

    const saved = await repo.save(book);

    await recordAuditLog(manager, {
      actor,
      action: "UPDATE",
      entityType: "Book",
      entityId: saved.id,
      summary: `Updated book "${saved.title}" (${saved.labelCode})`,
    });

    return saved;
  });
}

export async function deleteBook(id: string, actor: SessionPayload) {
  const ds = await getDataSource();
  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<Book>(TABLES.Book);
    const attRepo = manager.getRepository<Attachment>(TABLES.Attachment);
    const book = await repo.findOne({ where: { id } });
    if (!book) throw new NotFoundError("Book not found");

    const deliveryCount = await manager
      .getRepository<Delivery>(TABLES.Delivery)
      .count({ where: { bookId: id } });
    if (deliveryCount > 0) {
      throw new ConflictError(
        "Cannot delete a book that already has courier delivery records. Deactivate it instead."
      );
    }

    await attRepo.delete({ entityType: "book", entityId: id });
    await repo.remove(book);
    await recordAuditLog(manager, {
      actor,
      action: "DELETE",
      entityType: "Book",
      entityId: id,
      summary: `Deleted book "${book.title}" (${book.labelCode})`,
    });
    return { deleted: true };
  });
}

export async function listStudents(filters?: {
  status?: string;
  bookLabel?: string;
  search?: string;
}) {
  const ds = await getDataSource();
  const qb = ds
    .getRepository<Student>(TABLES.Student)
    .createQueryBuilder("s")
    .orderBy("s.createdAt", "DESC");

  if (filters?.status && filters.status !== "all") {
    qb.andWhere("s.dispatchStatus = :status", { status: filters.status });
  }
  if (filters?.bookLabel && filters.bookLabel !== "all") {
    qb.andWhere("LOWER(s.bookLabel) = LOWER(:bookLabel)", {
      bookLabel: filters.bookLabel,
    });
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim()}%`;
    qb.andWhere(
      "(s.name ILIKE :q OR s.phone ILIKE :q OR s.studentCode ILIKE :q OR s.bookLabel ILIKE :q OR s.address ILIKE :q)",
      { q }
    );
  }

  return qb.getMany();
}

export async function createStudent(
  rawInput: z.input<typeof studentSchema>,
  actor: SessionPayload
) {
  const input = studentSchema.parse(rawInput);
  const normalizedPhone = normalizeBdPhone(input.phone);
  if (!normalizedPhone) {
    throw new BadRequestError(
      "Enter a valid 11-digit Bangladeshi mobile number (e.g. 017XXXXXXXX)"
    );
  }
  const altPhone = input.altPhone?.trim()
    ? normalizeBdPhone(input.altPhone)
    : null;
  if (input.altPhone?.trim() && !altPhone) {
    throw new BadRequestError("Alternative phone must be a valid 11-digit BD mobile");
  }

  const ds = await getDataSource();
  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<Student>(TABLES.Student);
    const created = await repo.save(
      repo.create({
        studentCode: input.studentCode?.trim() || null,
        name: input.name,
        phone: normalizedPhone,
        altPhone,
        email: input.email?.trim() ? input.email.trim().toLowerCase() : null,
        address: input.address,
        district: input.district?.trim() || null,
        thana: input.thana?.trim() || null,
        cityId: input.cityId ?? null,
        zoneId: input.zoneId ?? null,
        areaId: input.areaId ?? null,
        bookLabel: normalizeCode(input.bookLabel),
        codAmount: Number(input.codAmount || "0").toFixed(2),
        dispatchStatus: input.dispatchStatus || "pending",
        notes: input.notes?.trim() || null,
      })
    );

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "Student",
      entityId: created.id,
      summary: `Added student "${created.name}" (${created.phone}) for book ${created.bookLabel}`,
    });

    return created;
  });
}

export async function bulkImportStudents(
  rawInput: z.input<typeof bulkStudentsSchema>,
  actor: SessionPayload
) {
  const parsed = bulkStudentsSchema.parse(rawInput);
  const ds = await getDataSource();

  const normalizedRows = parsed.students.map((row, idx) => {
    const phone = normalizeBdPhone(row.phone);
    if (!phone) {
      throw new BadRequestError(
        `Row ${idx + 1} (${row.name}): invalid 11-digit BD phone "${row.phone}"`
      );
    }
    const altPhone = row.altPhone?.trim() ? normalizeBdPhone(row.altPhone) : null;
    return {
      studentCode: row.studentCode?.trim() || null,
      name: row.name,
      phone,
      altPhone,
      email: row.email?.trim() ? row.email.trim().toLowerCase() : null,
      address: row.address,
      district: row.district?.trim() || null,
      thana: row.thana?.trim() || null,
      cityId: row.cityId ?? null,
      zoneId: row.zoneId ?? null,
      areaId: row.areaId ?? null,
      bookLabel: normalizeCode(row.bookLabel),
      codAmount: Number(row.codAmount || "0").toFixed(2),
      dispatchStatus: "pending" as const,
      notes: row.notes?.trim() || null,
    };
  });

  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<Student>(TABLES.Student);
    const entities = normalizedRows.map((item) => repo.create(item));
    const saved = await repo.save(entities);

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "Student",
      summary: `Bulk imported ${saved.length} students for book dispatch`,
    });

    return { importedCount: saved.length, students: saved };
  });
}

export async function updateStudent(
  id: string,
  rawInput: z.input<typeof studentSchema>,
  actor: SessionPayload
) {
  const input = studentSchema.parse(rawInput);
  const normalizedPhone = normalizeBdPhone(input.phone);
  if (!normalizedPhone) {
    throw new BadRequestError(
      "Enter a valid 11-digit Bangladeshi mobile number (e.g. 017XXXXXXXX)"
    );
  }
  const altPhone = input.altPhone?.trim()
    ? normalizeBdPhone(input.altPhone)
    : null;

  const ds = await getDataSource();
  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<Student>(TABLES.Student);
    const student = await repo.findOne({ where: { id } });
    if (!student) throw new NotFoundError("Student not found");

    student.studentCode = input.studentCode?.trim() || null;
    student.name = input.name;
    student.phone = normalizedPhone;
    student.altPhone = altPhone;
    student.email = input.email?.trim() ? input.email.trim().toLowerCase() : null;
    student.address = input.address;
    student.district = input.district?.trim() || null;
    student.thana = input.thana?.trim() || null;
    student.cityId = input.cityId ?? null;
    student.zoneId = input.zoneId ?? null;
    student.areaId = input.areaId ?? null;
    student.bookLabel = normalizeCode(input.bookLabel);
    student.codAmount = Number(input.codAmount || "0").toFixed(2);
    if (input.dispatchStatus) {
      student.dispatchStatus = input.dispatchStatus;
    }
    student.notes = input.notes?.trim() || null;

    const saved = await repo.save(student);
    await recordAuditLog(manager, {
      actor,
      action: "UPDATE",
      entityType: "Student",
      entityId: saved.id,
      summary: `Updated student "${saved.name}" (${saved.bookLabel})`,
    });
    return saved;
  });
}

export async function deleteStudent(id: string, actor: SessionPayload) {
  const ds = await getDataSource();
  return ds.transaction(async (manager) => {
    const repo = manager.getRepository<Student>(TABLES.Student);
    const student = await repo.findOne({ where: { id } });
    if (!student) throw new NotFoundError("Student not found");

    const deliveryCount = await manager
      .getRepository<Delivery>(TABLES.Delivery)
      .count({ where: { studentId: id } });
    if (deliveryCount > 0) {
      throw new ConflictError(
        "Cannot delete a student who already has delivery records."
      );
    }

    await repo.remove(student);
    await recordAuditLog(manager, {
      actor,
      action: "DELETE",
      entityType: "Student",
      entityId: id,
      summary: `Deleted student "${student.name}" (${student.phone})`,
    });
    return { deleted: true };
  });
}

async function executeCourierDispatch(params: {
  deliveryId: string;
  provider: CourierProviderId;
  actor: SessionPayload;
}) {
  const ds = await getDataSource();
  const settings = await getCompanySettings();

  const deliveryRepo = ds.getRepository<Delivery>(TABLES.Delivery);
  const studentRepo = ds.getRepository<Student>(TABLES.Student);

  const delivery = await deliveryRepo.findOne({
    where: { id: params.deliveryId },
    relations: { book: true, student: true },
  });
  if (!delivery) throw new NotFoundError("Delivery record not found");

  const result = await dispatchToCourier(params.provider, settings.courierConfigs, {
    invoiceNo: delivery.invoiceNo,
    recipientName: delivery.recipientName,
    recipientPhone: delivery.recipientPhone,
    alternativePhone: delivery.student?.altPhone ?? null,
    recipientAddress: delivery.recipientAddress,
    district: delivery.student?.district ?? null,
    thana: delivery.student?.thana ?? null,
    cityId: delivery.student?.cityId ?? null,
    zoneId: delivery.student?.zoneId ?? null,
    areaId: delivery.student?.areaId ?? null,
    codAmount: Number(delivery.codAmount || "0"),
    itemDescription: `${delivery.book?.title || delivery.bookLabel} (${
      delivery.scannedBarcode || delivery.bookLabel
    })`,
    weightKg: Number(delivery.book?.weightKg || "0.50"),
    note: `Book Label: ${delivery.bookLabel}`,
  });

  delivery.courierProvider = params.provider;
  delivery.apiRequestPayload = result.requestPayload;
  delivery.apiResponsePayload = result.responsePayload;

  let emailResult: EmailSendResult | null = null;

  if (result.success) {
    delivery.consignmentId = result.consignmentId;
    delivery.trackingCode = result.trackingCode;
    delivery.courierStatus = "booked";
    delivery.errorMessage = null;
    delivery.dispatchedAt = new Date();
    await deliveryRepo.save(delivery);

    if (delivery.student) {
      delivery.student.dispatchStatus = "booked";
      await studentRepo.save(delivery.student);
    }

    await ds.transaction(async (manager) => {
      await recordAuditLog(manager, {
        actor: params.actor,
        action: "CREATE",
        entityType: "Delivery",
        entityId: delivery.id,
        summary: `Dispatched "${delivery.bookLabel}" to ${delivery.recipientName} via ${params.provider} (Tracking: ${result.trackingCode || result.consignmentId || "N/A"})`,
      });
    });

    if (delivery.student?.email) {
      try {
        emailResult = await sendStudentDeliveryNotificationEmail({
          studentEmail: delivery.student.email,
          studentName: delivery.recipientName,
          invoiceNo: delivery.invoiceNo,
          courierProvider: params.provider,
          courierStatus: delivery.courierStatus,
          trackingCode: delivery.trackingCode,
          consignmentId: delivery.consignmentId,
          bookTitle: delivery.book?.title || delivery.bookLabel,
          bookLabel: delivery.bookLabel,
          scannedBarcode: delivery.scannedBarcode,
          recipientPhone: delivery.recipientPhone,
          recipientAddress: delivery.recipientAddress,
          codAmount: delivery.codAmount,
          dispatchedAt: delivery.dispatchedAt,
          settings,
        });
      } catch (err) {
        emailResult = {
          sent: false,
          recipient: delivery.student.email,
          reason:
            err instanceof Error
              ? err.message
              : "Failed to send tracking email to student",
        };
      }
    }
  } else {
    delivery.courierStatus = "api_failed";
    delivery.errorMessage = result.errorMessage;
    await deliveryRepo.save(delivery);

    if (delivery.student) {
      delivery.student.dispatchStatus = "failed";
      await studentRepo.save(delivery.student);
    }
  }

  return { delivery, result, emailResult };
}

/**
 * Option A: Immediate stock-in + FIFO pending-student match + instant Courier API dispatch.
 */
export async function scanBookBarcode(
  rawInput: z.input<typeof scanBarcodeSchema>,
  actor: SessionPayload
) {
  const input = scanBarcodeSchema.parse(rawInput);
  const ds = await getDataSource();
  const settings = await getCompanySettings();
  const activeProvider: CourierProviderId =
    settings.activeCourierProvider || "steadfast";
  const shouldAutoDispatch =
    input.autoDispatch ?? settings.autoDispatchOnScan ?? true;

  const reservation = await ds.transaction(async (manager) => {
    const bookRepo = manager.getRepository<Book>(TABLES.Book);
    const scanRepo = manager.getRepository<BookScanLog>(TABLES.BookScanLog);
    const studentRepo = manager.getRepository<Student>(TABLES.Student);
    const deliveryRepo = manager.getRepository<Delivery>(TABLES.Delivery);

    const activeBooks = await bookRepo.find({ where: { isActive: true } });
    const match = matchBookBarcode(input.barcode, activeBooks);
    if (!match) {
      throw new NotFoundError(
        `No active book matches scanned barcode "${input.barcode.trim()}"`
      );
    }

    const lockedBook = await bookRepo
      .createQueryBuilder("b")
      .setLock("pessimistic_write")
      .where("b.id = :id", { id: match.book.id })
      .getOne();

    if (!lockedBook) {
      throw new NotFoundError("Matched book record not found");
    }

    let assignedSerial = match.serialCode;
    let effectiveBarcode = match.scannedBarcode;
    let autoGeneratedSerial = false;

    if (assignedSerial) {
      const existingSerial = await scanRepo.findOne({
        where: { bookId: lockedBook.id, serialCode: assignedSerial },
      });
      if (existingSerial) {
        throw new ConflictError(
          `Duplicate copy! Serial "${assignedSerial}" for "${lockedBook.title}" was already scanned.`
        );
      }
    } else {
      const prevRows = await scanRepo
        .createQueryBuilder("l")
        .select("l.serialCode", "serialCode")
        .where("l.bookId = :bookId AND l.serialCode IS NOT NULL", {
          bookId: lockedBook.id,
        })
        .getRawMany<{ serialCode: string | null }>();
      assignedSerial = computeNextSerialCode(
        prevRows.map((r) => r.serialCode),
        lockedBook.totalReceived
      );
      effectiveBarcode = `${match.matchedLabel}-${assignedSerial}`;
      autoGeneratedSerial = true;
    }

    lockedBook.totalReceived += 1;
    lockedBook.availableStock += 1;

    const scanLog = await scanRepo.save(
      scanRepo.create({
        bookId: lockedBook.id,
        matchedLabel: match.matchedLabel,
        scannedBarcode: effectiveBarcode,
        serialCode: assignedSerial,
        actionType: "stock_in",
        scannedById: actor.userId,
        scannedByName: actor.name,
      })
    );

    let matchedStudent: Student | null = null;
    let delivery: Delivery | null = null;

    if (shouldAutoDispatch) {
      matchedStudent = await studentRepo
        .createQueryBuilder("s")
        .setLock("pessimistic_write")
        .setOnLocked("skip_locked")
        .where("LOWER(s.bookLabel) = LOWER(:label)", {
          label: lockedBook.labelCode,
        })
        .andWhere("s.dispatchStatus = :status", { status: "pending" })
        .orderBy("s.createdAt", "ASC")
        .getOne();

      if (matchedStudent) {
        lockedBook.availableStock -= 1;
        lockedBook.dispatchedCount += 1;
        matchedStudent.dispatchStatus = "booked";
        await studentRepo.save(matchedStudent);

        delivery = await deliveryRepo.save(
          deliveryRepo.create({
            invoiceNo: generateDeliveryInvoiceNo(),
            studentId: matchedStudent.id,
            bookId: lockedBook.id,
            scanLogId: scanLog.id,
            bookLabel: lockedBook.labelCode,
            scannedBarcode: effectiveBarcode,
            courierProvider: activeProvider,
            courierStatus: "pending_api",
            recipientName: matchedStudent.name,
            recipientPhone: matchedStudent.phone,
            recipientAddress: matchedStudent.address,
            codAmount: matchedStudent.codAmount || "0.00",
          })
        );

        scanLog.actionType = "auto_dispatched";
        scanLog.deliveryId = delivery.id;
        scanLog.studentId = matchedStudent.id;
        await scanRepo.save(scanLog);
      }
    }

    const savedBook = await bookRepo.save(lockedBook);

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "BookScanLog",
      entityId: scanLog.id,
      summary: matchedStudent
        ? `Scanned ${effectiveBarcode} (${savedBook.title}) & matched student ${matchedStudent.name}`
        : `Scanned ${effectiveBarcode} (${savedBook.title}) into available stock (Stock: ${savedBook.availableStock})`,
    });

    return {
      book: savedBook,
      scanLog,
      matchedStudent,
      delivery,
      match,
      assignedSerial,
      effectiveBarcode,
      autoGeneratedSerial,
    };
  });

  if (!reservation.delivery) {
    return {
      book: reservation.book,
      scanLog: reservation.scanLog,
      serialCode: reservation.assignedSerial,
      effectiveBarcode: reservation.effectiveBarcode,
      autoGeneratedSerial: reservation.autoGeneratedSerial,
      matchedStudent: null,
      delivery: null,
      dispatchAttempted: false,
      dispatchSuccess: false,
      courierProvider: activeProvider,
      message: shouldAutoDispatch
        ? `Stored "${reservation.book.title}" [Serial: ${reservation.effectiveBarcode}] (Available: ${reservation.book.availableStock}). No pending student waiting for ${reservation.book.labelCode}.`
        : `Stored "${reservation.book.title}" [Serial: ${reservation.effectiveBarcode}] into stock (Available: ${reservation.book.availableStock}).`,
    };
  }

  const { delivery, result, emailResult } = await executeCourierDispatch({
    deliveryId: reservation.delivery.id,
    provider: activeProvider,
    actor,
  });

  const emailNote = emailResult?.sent
    ? ` · Tracking email sent to ${emailResult.recipient}`
    : "";

  return {
    book: reservation.book,
    scanLog: reservation.scanLog,
    serialCode: reservation.assignedSerial,
    effectiveBarcode: reservation.effectiveBarcode,
    autoGeneratedSerial: reservation.autoGeneratedSerial,
    matchedStudent: reservation.matchedStudent,
    delivery,
    emailResult,
    dispatchAttempted: true,
    dispatchSuccess: result.success,
    courierProvider: activeProvider,
    message: result.success
      ? `Stored "${reservation.book.title}" [${reservation.effectiveBarcode}] & booked ${activeProvider.toUpperCase()} delivery for ${
          reservation.matchedStudent?.name
        } (Tracking: ${delivery.trackingCode || delivery.consignmentId || delivery.invoiceNo})${emailNote}`
      : `Book [${reservation.effectiveBarcode}] allocated to ${reservation.matchedStudent?.name}, but ${activeProvider.toUpperCase()} API failed: ${
          result.errorMessage
        }. You can retry from Deliveries.`,
  };
}

/**
 * Matches already-in-stock books with any pending students (e.g. students added after scanning).
 */
export async function dispatchAvailableStock(
  actor: SessionPayload,
  bookId?: string
) {
  const ds = await getDataSource();
  const settings = await getCompanySettings();
  const activeProvider: CourierProviderId =
    settings.activeCourierProvider || "steadfast";

  const reservedIds = await ds.transaction(async (manager) => {
    const bookRepo = manager.getRepository<Book>(TABLES.Book);
    const studentRepo = manager.getRepository<Student>(TABLES.Student);
    const deliveryRepo = manager.getRepository<Delivery>(TABLES.Delivery);

    const qb = bookRepo
      .createQueryBuilder("b")
      .setLock("pessimistic_write")
      .where("b.isActive = true AND b.availableStock > 0");
    if (bookId) {
      qb.andWhere("b.id = :bookId", { bookId });
    }
    const booksWithStock = await qb.getMany();
    const createdDeliveryIds: string[] = [];

    for (const book of booksWithStock) {
      while (book.availableStock > 0) {
        const student = await studentRepo
          .createQueryBuilder("s")
          .setLock("pessimistic_write")
          .setOnLocked("skip_locked")
          .where("LOWER(s.bookLabel) = LOWER(:label)", { label: book.labelCode })
          .andWhere("s.dispatchStatus = :status", { status: "pending" })
          .orderBy("s.createdAt", "ASC")
          .getOne();

        if (!student) break;

        book.availableStock -= 1;
        book.dispatchedCount += 1;
        student.dispatchStatus = "booked";
        await studentRepo.save(student);

        const delivery = await deliveryRepo.save(
          deliveryRepo.create({
            invoiceNo: generateDeliveryInvoiceNo(),
            studentId: student.id,
            bookId: book.id,
            bookLabel: book.labelCode,
            scannedBarcode: book.labelCode,
            courierProvider: activeProvider,
            courierStatus: "pending_api",
            recipientName: student.name,
            recipientPhone: student.phone,
            recipientAddress: student.address,
            codAmount: student.codAmount || "0.00",
          })
        );
        createdDeliveryIds.push(delivery.id);
      }
      await bookRepo.save(book);
    }

    return createdDeliveryIds;
  });

  let successCount = 0;
  let failedCount = 0;

  for (const deliveryId of reservedIds) {
    const { result } = await executeCourierDispatch({
      deliveryId,
      provider: activeProvider,
      actor,
    });
    if (result.success) successCount += 1;
    else failedCount += 1;
  }

  return {
    totalMatched: reservedIds.length,
    successCount,
    failedCount,
    provider: activeProvider,
  };
}

export async function listRecentScans(limit = 50) {
  const ds = await getDataSource();
  return ds
    .getRepository<BookScanLog>(TABLES.BookScanLog)
    .createQueryBuilder("l")
    .leftJoinAndSelect("l.book", "book")
    .orderBy("l.createdAt", "DESC")
    .take(Math.min(limit, 200))
    .getMany();
}

export async function listDeliveries(filters?: {
  status?: string;
  provider?: string;
  search?: string;
}) {
  const ds = await getDataSource();
  const qb = ds
    .getRepository<Delivery>(TABLES.Delivery)
    .createQueryBuilder("d")
    .leftJoinAndSelect("d.book", "book")
    .leftJoinAndSelect("d.student", "student")
    .orderBy("d.createdAt", "DESC");

  if (filters?.status && filters.status !== "all") {
    qb.andWhere("d.courierStatus = :status", { status: filters.status });
  }
  if (filters?.provider && filters.provider !== "all") {
    qb.andWhere("d.courierProvider = :provider", { provider: filters.provider });
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim()}%`;
    qb.andWhere(
      "(d.invoiceNo ILIKE :q OR d.trackingCode ILIKE :q OR d.consignmentId ILIKE :q OR d.recipientName ILIKE :q OR d.recipientPhone ILIKE :q OR d.bookLabel ILIKE :q)",
      { q }
    );
  }

  return qb.getMany();
}

export async function retryDeliveryCourier(
  deliveryId: string,
  actor: SessionPayload,
  overrideProvider?: CourierProviderId
) {
  const ds = await getDataSource();
  const settings = await getCompanySettings();
  const provider: CourierProviderId =
    overrideProvider || settings.activeCourierProvider || "steadfast";

  const deliveryRepo = ds.getRepository<Delivery>(TABLES.Delivery);
  const delivery = await deliveryRepo.findOne({
    where: { id: deliveryId },
    relations: { student: true },
  });
  if (!delivery) throw new NotFoundError("Delivery not found");

  if (
    delivery.courierStatus !== "api_failed" &&
    delivery.courierStatus !== "pending_api"
  ) {
    throw new BadRequestError(
      "Only failed or pending-API deliveries can be retried."
    );
  }

  // Refresh recipient snapshot from student record in case phone/address was corrected
  if (delivery.student) {
    delivery.recipientName = delivery.student.name;
    delivery.recipientPhone = delivery.student.phone;
    delivery.recipientAddress = delivery.student.address;
    delivery.codAmount = delivery.student.codAmount || "0.00";
  }
  if (delivery.apiResponsePayload) {
    delivery.invoiceNo = generateDeliveryInvoiceNo();
  }
  delivery.courierStatus = "pending_api";
  await deliveryRepo.save(delivery);

  return executeCourierDispatch({
    deliveryId: delivery.id,
    provider,
    actor,
  });
}

export async function syncDeliveryCourierStatus(
  deliveryId: string,
  actor: SessionPayload
) {
  const ds = await getDataSource();
  const settings = await getCompanySettings();
  const deliveryRepo = ds.getRepository<Delivery>(TABLES.Delivery);
  const studentRepo = ds.getRepository<Student>(TABLES.Student);

  const delivery = await deliveryRepo.findOne({
    where: { id: deliveryId },
    relations: { student: true },
  });
  if (!delivery) throw new NotFoundError("Delivery not found");

  const statusResult = await checkCourierStatus(
    delivery.courierProvider,
    settings.courierConfigs,
    {
      consignmentId: delivery.consignmentId,
      trackingCode: delivery.trackingCode,
      invoiceNo: delivery.invoiceNo,
    }
  );

  if (!statusResult.success) {
    throw new BadRequestError(
      statusResult.errorMessage || "Failed to fetch live courier status"
    );
  }

  const normalized = statusResult.courierStatus.toLowerCase();
  let mappedStatus: DeliveryStatus = delivery.courierStatus;
  if (normalized.includes("delivered") && !normalized.includes("partial")) {
    mappedStatus = "delivered";
  } else if (normalized.includes("cancel") || normalized.includes("return")) {
    mappedStatus = "cancelled";
  } else if (
    normalized.includes("transit") ||
    normalized.includes("pickup") ||
    normalized.includes("picked") ||
    normalized.includes("ready-for-delivery") ||
    normalized.includes("delivery-in-progress")
  ) {
    mappedStatus = "in_transit";
  } else if (normalized.includes("review")) {
    mappedStatus = "in_review";
  }

  delivery.courierStatus = mappedStatus;
  delivery.apiResponsePayload = statusResult.rawPayload;
  await deliveryRepo.save(delivery);

  if (delivery.student && (mappedStatus === "delivered" || mappedStatus === "cancelled")) {
    delivery.student.dispatchStatus =
      mappedStatus === "delivered" ? "delivered" : "cancelled";
    await studentRepo.save(delivery.student);
  }

  await ds.transaction(async (manager) => {
    await recordAuditLog(manager, {
      actor,
      action: "UPDATE",
      entityType: "Delivery",
      entityId: delivery.id,
      summary: `Synced courier status for ${delivery.invoiceNo}: ${statusResult.courierStatus}`,
    });
  });

  return {
    delivery,
    rawCourierStatus: statusResult.courierStatus,
    events: statusResult.events,
    checkedAt: statusResult.checkedAt,
  };
}

export async function trackStudentOrders(
  studentId: string,
  actor: SessionPayload
) {
  if (!z.string().uuid().safeParse(studentId).success) {
    throw new NotFoundError("Student not found");
  }
  const ds = await getDataSource();
  const student = await ds
    .getRepository<Student>(TABLES.Student)
    .findOne({ where: { id: studentId } });
  if (!student) throw new NotFoundError("Student not found");

  const deliveries = await ds
    .getRepository<Delivery>(TABLES.Delivery)
    .createQueryBuilder("d")
    .leftJoinAndSelect("d.book", "book")
    .where("d.studentId = :studentId", { studentId })
    .orderBy("d.createdAt", "DESC")
    .getMany();

  const tracks: Array<{
    deliveryId: string;
    invoiceNo: string;
    provider: string;
    success: boolean;
    rawCourierStatus: string | null;
    mappedStatus: string;
    events: Array<{ message: string; messageBn?: string; timestamp?: string }>;
    checkedAt: string;
    errorMessage: string | null;
  }> = [];

  const updatedDeliveries: Delivery[] = [];
  for (const d of deliveries) {
    if (d.courierStatus === "api_failed" || d.courierStatus === "pending_api") {
      updatedDeliveries.push(d);
      tracks.push({
        deliveryId: d.id,
        invoiceNo: d.invoiceNo,
        provider: d.courierProvider,
        success: false,
        rawCourierStatus: null,
        mappedStatus: d.courierStatus,
        events: [],
        checkedAt: new Date().toISOString(),
        errorMessage:
          d.errorMessage || "Parcel has not been booked with courier API yet.",
      });
      continue;
    }

    try {
      const synced = await syncDeliveryCourierStatus(d.id, actor);
      updatedDeliveries.push({ ...d, ...synced.delivery });
      tracks.push({
        deliveryId: d.id,
        invoiceNo: d.invoiceNo,
        provider: d.courierProvider,
        success: true,
        rawCourierStatus: synced.rawCourierStatus,
        mappedStatus: synced.delivery.courierStatus,
        events: synced.events,
        checkedAt: synced.checkedAt,
        errorMessage: null,
      });
    } catch (err) {
      updatedDeliveries.push(d);
      tracks.push({
        deliveryId: d.id,
        invoiceNo: d.invoiceNo,
        provider: d.courierProvider,
        success: false,
        rawCourierStatus: null,
        mappedStatus: d.courierStatus,
        events: [],
        checkedAt: new Date().toISOString(),
        errorMessage:
          err instanceof Error ? err.message : "Failed to track from courier API",
      });
    }
  }

  const refreshedStudent = await ds
    .getRepository<Student>(TABLES.Student)
    .findOne({ where: { id: studentId } });

  return {
    student: refreshedStudent || student,
    deliveries: updatedDeliveries,
    tracks,
  };
}

export async function getBookById(id: string) {
  if (!z.string().uuid().safeParse(id).success) {
    throw new NotFoundError("Book not found");
  }
  const ds = await getDataSource();
  const book = await ds
    .getRepository<Book>(TABLES.Book)
    .findOne({ where: { id } });
  if (!book) throw new NotFoundError("Book not found");

  const [scanLogs, deliveries, students] = await Promise.all([
    ds
      .getRepository<BookScanLog>(TABLES.BookScanLog)
      .createQueryBuilder("l")
      .where("l.bookId = :id", { id })
      .orderBy("l.createdAt", "DESC")
      .take(200)
      .getMany(),
    ds
      .getRepository<Delivery>(TABLES.Delivery)
      .createQueryBuilder("d")
      .leftJoinAndSelect("d.student", "student")
      .where("d.bookId = :id", { id })
      .orderBy("d.createdAt", "DESC")
      .take(200)
      .getMany(),
    ds
      .getRepository<Student>(TABLES.Student)
      .createQueryBuilder("s")
      .where("LOWER(s.bookLabel) = LOWER(:label)", { label: book.labelCode })
      .orderBy("s.createdAt", "ASC")
      .getMany(),
  ]);

  const pendingStudentsCount = students.filter(
    (s) => s.dispatchStatus === "pending"
  ).length;

  return {
    book: { ...book, pendingStudentsCount },
    scanLogs,
    deliveries,
    students,
  };
}

export async function getStudentById(id: string) {
  if (!z.string().uuid().safeParse(id).success) {
    throw new NotFoundError("Student not found");
  }
  const ds = await getDataSource();
  const student = await ds
    .getRepository<Student>(TABLES.Student)
    .findOne({ where: { id } });
  if (!student) throw new NotFoundError("Student not found");

  const [book, deliveries] = await Promise.all([
    ds
      .getRepository<Book>(TABLES.Book)
      .createQueryBuilder("b")
      .where("LOWER(b.labelCode) = LOWER(:label)", { label: student.bookLabel })
      .getOne(),
    ds
      .getRepository<Delivery>(TABLES.Delivery)
      .createQueryBuilder("d")
      .leftJoinAndSelect("d.book", "book")
      .where("d.studentId = :id", { id })
      .orderBy("d.createdAt", "DESC")
      .getMany(),
  ]);

  return { student, book, deliveries };
}

export async function getDeliveryById(id: string) {
  if (!z.string().uuid().safeParse(id).success) {
    throw new NotFoundError("Delivery not found");
  }
  const ds = await getDataSource();
  const delivery = await ds
    .getRepository<Delivery>(TABLES.Delivery)
    .findOne({
      where: { id },
      relations: { book: true, student: true },
    });
  if (!delivery) throw new NotFoundError("Delivery not found");
  return delivery;
}

export async function sendDeliveryEmailById(
  deliveryId: string,
  actor: SessionPayload
) {
  if (!z.string().uuid().safeParse(deliveryId).success) {
    throw new NotFoundError("Delivery not found");
  }
  const ds = await getDataSource();
  const [delivery, settings] = await Promise.all([
    ds.getRepository<Delivery>(TABLES.Delivery).findOne({
      where: { id: deliveryId },
      relations: { book: true, student: true },
    }),
    getCompanySettings(),
  ]);

  if (!delivery) throw new NotFoundError("Delivery not found");
  if (!delivery.student?.email) {
    throw new BadRequestError(
      "This student does not have an email address. Edit the student record to add one."
    );
  }

  const emailResult = await sendStudentDeliveryNotificationEmail({
    studentEmail: delivery.student.email,
    studentName: delivery.recipientName,
    invoiceNo: delivery.invoiceNo,
    courierProvider: delivery.courierProvider,
    courierStatus: delivery.courierStatus,
    trackingCode: delivery.trackingCode,
    consignmentId: delivery.consignmentId,
    bookTitle: delivery.book?.title || delivery.bookLabel,
    bookLabel: delivery.bookLabel,
    scannedBarcode: delivery.scannedBarcode,
    recipientPhone: delivery.recipientPhone,
    recipientAddress: delivery.recipientAddress,
    codAmount: delivery.codAmount,
    dispatchedAt: delivery.dispatchedAt,
    settings,
    force: true,
  });

  if (emailResult.sent) {
    await ds.transaction(async (manager) => {
      await recordAuditLog(manager, {
        actor,
        action: "UPDATE",
        entityType: "Delivery",
        entityId: delivery.id,
        summary: `Sent courier tracking email (${delivery.invoiceNo}) to ${emailResult.recipient}`,
      });
    });
  }

  return emailResult;
}

export async function getBookDispatchSummaryReport(params?: {
  period?: string | null;
  date?: string | null;
  startDate?: string | null;
  endDate?: string | null;
}) {
  const range = resolveDispatchReportRange({
    period: params?.period,
    date: params?.date,
    startDate: params?.startDate,
    endDate: params?.endDate,
  });

  const ds = await getDataSource();
  const [books, students, scansInRange, deliveriesInRange] = await Promise.all([
    ds
      .getRepository<Book>(TABLES.Book)
      .createQueryBuilder("b")
      .orderBy("b.labelCode", "ASC")
      .getMany(),
    ds.getRepository<Student>(TABLES.Student).find(),
    ds
      .getRepository<BookScanLog>(TABLES.BookScanLog)
      .createQueryBuilder("l")
      .where("l.createdAt >= :startIso AND l.createdAt <= :endIso", {
        startIso: range.startIso,
        endIso: range.endIso,
      })
      .orderBy("l.createdAt", "ASC")
      .getMany(),
    ds
      .getRepository<Delivery>(TABLES.Delivery)
      .createQueryBuilder("d")
      .where("d.createdAt >= :startIso AND d.createdAt <= :endIso", {
        startIso: range.startIso,
        endIso: range.endIso,
      })
      .orderBy("d.createdAt", "ASC")
      .getMany(),
  ]);

  const pendingByLabel = new Map<string, number>();
  for (const s of students) {
    if (s.dispatchStatus === "pending") {
      const k = s.bookLabel.toLowerCase();
      pendingByLabel.set(k, (pendingByLabel.get(k) ?? 0) + 1);
    }
  }

  const scanCountByBook = new Map<string, number>();
  for (const l of scansInRange) {
    scanCountByBook.set(l.bookId, (scanCountByBook.get(l.bookId) ?? 0) + 1);
  }

  const deliveryStatsByBook = new Map<
    string,
    { total: number; booked: number; delivered: number; failed: number }
  >();
  const courierMap = new Map<
    string,
    { provider: string; total: number; booked: number; delivered: number; failed: number }
  >();
  const dailyMap = new Map<
    string,
    { date: string; stockedInCount: number; dispatchedCount: number; deliveredCount: number }
  >();

  for (const l of scansInRange) {
    const day = toDhakaDateKey(l.createdAt);
    const entry = dailyMap.get(day) ?? {
      date: day,
      stockedInCount: 0,
      dispatchedCount: 0,
      deliveredCount: 0,
    };
    entry.stockedInCount += 1;
    dailyMap.set(day, entry);
  }

  let totalBooked = 0;
  let totalDelivered = 0;
  let totalFailed = 0;

  for (const d of deliveriesInRange) {
    const isFailed = d.courierStatus === "api_failed";
    const isDelivered = d.courierStatus === "delivered";
    const isBooked = !isFailed && d.courierStatus !== "cancelled";

    if (isFailed) totalFailed += 1;
    if (isDelivered) totalDelivered += 1;
    if (isBooked) totalBooked += 1;

    const bs = deliveryStatsByBook.get(d.bookId) ?? {
      total: 0,
      booked: 0,
      delivered: 0,
      failed: 0,
    };
    bs.total += 1;
    if (isBooked) bs.booked += 1;
    if (isDelivered) bs.delivered += 1;
    if (isFailed) bs.failed += 1;
    deliveryStatsByBook.set(d.bookId, bs);

    const cs = courierMap.get(d.courierProvider) ?? {
      provider: d.courierProvider,
      total: 0,
      booked: 0,
      delivered: 0,
      failed: 0,
    };
    cs.total += 1;
    if (isBooked) cs.booked += 1;
    if (isDelivered) cs.delivered += 1;
    if (isFailed) cs.failed += 1;
    courierMap.set(d.courierProvider, cs);

    const day = toDhakaDateKey(d.createdAt);
    const dayEntry = dailyMap.get(day) ?? {
      date: day,
      stockedInCount: 0,
      dispatchedCount: 0,
      deliveredCount: 0,
    };
    dayEntry.dispatchedCount += 1;
    if (isDelivered) dayEntry.deliveredCount += 1;
    dailyMap.set(day, dayEntry);
  }

  const byBook = books.map((b) => {
    const dsBook = deliveryStatsByBook.get(b.id) ?? {
      total: 0,
      booked: 0,
      delivered: 0,
      failed: 0,
    };
    return {
      bookId: b.id,
      labelCode: b.labelCode,
      title: b.title,
      subject: b.subject,
      imageUrl: b.imageUrl,
      stockedInCount: scanCountByBook.get(b.id) ?? 0,
      dispatchedCount: dsBook.total,
      bookedCount: dsBook.booked,
      deliveredCount: dsBook.delivered,
      failedCount: dsBook.failed,
      currentAvailableStock: b.availableStock,
      totalReceivedAllTime: b.totalReceived,
      totalDispatchedAllTime: b.dispatchedCount,
      pendingStudentsCount: pendingByLabel.get(b.labelCode.toLowerCase()) ?? 0,
    };
  });

  const dailyBreakdown = Array.from(dailyMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  return {
    range,
    totals: {
      totalStockedIn: scansInRange.length,
      totalDispatched: deliveriesInRange.length,
      bookedCount: totalBooked,
      deliveredCount: totalDelivered,
      failedCount: totalFailed,
      currentAvailableStock: books.reduce((sum, b) => sum + b.availableStock, 0),
      pendingStudentsCount: students.filter((s) => s.dispatchStatus === "pending").length,
      activeBooksCount: books.filter((b) => b.isActive).length,
    },
    byBook,
    byCourier: Array.from(courierMap.values()),
    dailyBreakdown,
  };
}

export interface PublicBookOption {
  id: string;
  labelCode: string;
  title: string;
  author: string | null;
  subject: string | null;
  unitPrice: string;
  imageUrl: string | null;
}

export async function listPublicActiveBooksForRegistration(
  token: string
): Promise<PublicBookOption[]> {
  const ds = await getDataSource();
  const books = await ds.getRepository<Book>(TABLES.Book).find({
    where: { isActive: true },
    order: { title: "ASC" },
  });

  return books.map((b) => ({
    id: b.id,
    labelCode: b.labelCode,
    title: b.title,
    author: b.author,
    subject: b.subject,
    unitPrice: b.unitPrice,
    imageUrl: b.imageUrl
      ? b.imageUrl.startsWith("/api/attachments/")
        ? `/api/public/student-register/book-image/${b.id}?token=${encodeURIComponent(token)}`
        : b.imageUrl
      : null,
  }));
}

export async function registerStudentFromPublicLink(
  rawInput: z.input<typeof publicStudentRegisterSchema>,
  invite: { invitedBy: string; defaultBookId?: string }
) {
  const parsed = publicStudentRegisterSchema.parse(rawInput);
  const ds = await getDataSource();
  const book = await ds.getRepository<Book>(TABLES.Book).findOne({
    where: { id: parsed.bookId, isActive: true },
  });
  if (!book) {
    throw new NotFoundError("Selected book is not available for registration.");
  }

  const created = await createStudent(
    {
      name: parsed.name,
      phone: parsed.phone,
      altPhone: parsed.altPhone || null,
      email: parsed.email || null,
      address: parsed.address,
      district: parsed.district || null,
      thana: parsed.thana || null,
      bookLabel: book.labelCode,
      codAmount: Number(book.unitPrice || "0").toFixed(2),
      dispatchStatus: "pending",
      notes: parsed.notes?.trim()
        ? `${parsed.notes.trim()} (Self-registered via link)`
        : `Self-registered via link (invited by ${invite.invitedBy})`,
    },
    {
      userId: "",
      email: parsed.email?.trim() || `student-register:${invite.invitedBy}`,
      name: parsed.name,
      role: "viewer",
    }
  );

  return {
    student: {
      id: created.id,
      name: created.name,
      phone: created.phone,
      bookLabel: created.bookLabel,
    },
    book: {
      id: book.id,
      labelCode: book.labelCode,
      title: book.title,
      author: book.author,
      unitPrice: book.unitPrice,
    },
  };
}

export async function getCourierEarningsSummary(): Promise<CourierEarningsSummary> {
  const ds = await getDataSource();
  const deliveries = await ds
    .getRepository<Delivery>(TABLES.Delivery)
    .createQueryBuilder("d")
    .leftJoinAndSelect("d.book", "book")
    .where("d.courierStatus IN (:...statuses)", {
      statuses: ["booked", "in_review", "in_transit", "delivered"],
    })
    .getMany();

  return summarizeCourierEarnings(deliveries);
}

export async function confirmDeliveryDelivered(
  deliveryId: string,
  actor: SessionPayload
) {
  if (!z.string().uuid().safeParse(deliveryId).success) {
    throw new NotFoundError("Delivery not found");
  }
  const ds = await getDataSource();
  return ds.transaction(async (manager) => {
    const deliveryRepo = manager.getRepository<Delivery>(TABLES.Delivery);
    const studentRepo = manager.getRepository<Student>(TABLES.Student);

    const delivery = await deliveryRepo.findOne({
      where: { id: deliveryId },
      relations: { student: true },
    });
    if (!delivery) throw new NotFoundError("Delivery not found");

    if (
      delivery.courierStatus === "cancelled" ||
      delivery.courierStatus === "api_failed" ||
      delivery.courierStatus === "pending_api"
    ) {
      throw new BadRequestError(
        `Cannot mark a "${delivery.courierStatus}" order as delivered.`
      );
    }

    if (delivery.courierStatus !== "delivered") {
      delivery.courierStatus = "delivered";
      await deliveryRepo.save(delivery);
    }

    if (delivery.student && delivery.student.dispatchStatus !== "delivered") {
      delivery.student.dispatchStatus = "delivered";
      await studentRepo.save(delivery.student);
    }

    await recordAuditLog(manager, {
      actor,
      action: "UPDATE",
      entityType: "Delivery",
      entityId: delivery.id,
      summary: `Confirmed delivery ${delivery.invoiceNo} as delivered`,
    });

    return delivery;
  });
}

export async function syncAllActiveDeliveries(actor: SessionPayload) {
  const ds = await getDataSource();
  const activeDeliveries = await ds.getRepository<Delivery>(TABLES.Delivery).find({
    where: {
      courierStatus: In(["booked", "in_review", "in_transit"]),
    },
    order: { createdAt: "DESC" },
    take: 100,
  });

  let updatedCount = 0;
  let newlyDeliveredCount = 0;
  let failedCount = 0;

  for (const d of activeDeliveries) {
    try {
      const prevStatus = d.courierStatus;
      const synced = await syncDeliveryCourierStatus(d.id, actor);
      if (synced.delivery.courierStatus !== prevStatus) {
        updatedCount += 1;
        if (synced.delivery.courierStatus === "delivered") {
          newlyDeliveredCount += 1;
        }
      }
    } catch {
      failedCount += 1;
    }
  }

  return {
    checkedCount: activeDeliveries.length,
    updatedCount,
    newlyDeliveredCount,
    failedCount,
  };
}

const postCourierEarningsSchema = z.object({
  accountId: z.string().uuid("Select a destination account"),
  categoryId: z.string().uuid().optional().nullable(),
  paymentMethod: z
    .enum([
      "cash",
      "bank_transfer",
      "cheque",
      "mobile_banking",
      "card",
      "other",
    ])
    .optional()
    .default("bank_transfer"),
  bookId: z.string().uuid().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export async function postCourierEarningsToIncome(
  rawInput: z.input<typeof postCourierEarningsSchema>,
  actor: SessionPayload
) {
  const input = postCourierEarningsSchema.parse(rawInput);
  const ds = await getDataSource();
  const todayDate = toDhakaDateKey(new Date());

  return ds.transaction(async (manager) => {
    const deliveryRepo = manager.getRepository<Delivery>(TABLES.Delivery);
    const bookRepo = manager.getRepository<Book>(TABLES.Book);
    const catRepo = manager.getRepository<TransactionCategory>(
      TABLES.TransactionCategory
    );
    const txRepo = manager.getRepository<Transaction>(TABLES.Transaction);

    const qb = deliveryRepo
      .createQueryBuilder("d")
      .setLock("pessimistic_write")
      .where("d.courierStatus = :status", { status: "delivered" })
      .andWhere("d.incomePostedAt IS NULL");

    if (input.bookId) {
      qb.andWhere("d.bookId = :bookId", { bookId: input.bookId });
    }

    const lockedDeliveries = await qb.getMany();
    if (lockedDeliveries.length === 0) {
      throw new BadRequestError(
        "No unposted confirmed courier deliveries available to transfer."
      );
    }

    const uniqueBookIds = Array.from(
      new Set(lockedDeliveries.map((d) => d.bookId))
    );
    const books = await bookRepo.find({ where: { id: In(uniqueBookIds) } });
    const bookMap = new Map(books.map((b) => [b.id, b]));

    let resolvedCategory: TransactionCategory | null = null;
    if (input.categoryId) {
      resolvedCategory = await catRepo.findOne({
        where: { id: input.categoryId, type: "income" },
      });
      if (!resolvedCategory) {
        throw new BadRequestError("Selected income category was not found");
      }
    } else {
      resolvedCategory = await catRepo
        .createQueryBuilder("c")
        .where("c.type = :type", { type: "income" })
        .andWhere("c.isActive = true")
        .andWhere(
          "(LOWER(c.name) LIKE :bookQ OR LOWER(c.name) LIKE :salesQ)",
          { bookQ: "%book%", salesQ: "%sale%" }
        )
        .orderBy("c.createdAt", "ASC")
        .getOne();
    }

    const perBookTotals = new Map<
      string,
      {
        bookId: string;
        labelCode: string;
        title: string;
        count: number;
        cents: bigint;
      }
    >();
    const eligibleDeliveries: Delivery[] = [];
    let totalCents = 0n;

    for (const d of lockedDeliveries) {
      const book = bookMap.get(d.bookId) ?? null;
      const cents = resolveDeliveryEarningCents({
        codAmount: d.codAmount,
        book,
      });
      if (cents <= 0n) continue;

      eligibleDeliveries.push(d);
      totalCents += cents;

      const cur = perBookTotals.get(d.bookId) ?? {
        bookId: d.bookId,
        labelCode: book?.labelCode || d.bookLabel,
        title: book?.title || d.bookLabel,
        count: 0,
        cents: 0n,
      };
      cur.count += 1;
      cur.cents += cents;
      perBookTotals.set(d.bookId, cur);
    }

    if (totalCents <= 0n || eligibleDeliveries.length === 0) {
      throw new BadRequestError(
        "Confirmed deliveries have ৳0.00 COD/price; set book unit price or COD amount first."
      );
    }

    const totalAmount = fromCents(totalCents);
    const bookBreakdown = Array.from(perBookTotals.values());
    const lineItems: TransactionLineItem[] = bookBreakdown.map((b) => ({
      categoryId: resolvedCategory?.id ?? null,
      categoryCode: resolvedCategory?.code ?? "",
      particulars: `${b.title} (${b.labelCode}) × ${b.count} delivered`,
      amount: fromCents(b.cents),
    }));

    const txTitle =
      bookBreakdown.length === 1
        ? `Book Sales: ${bookBreakdown[0].title} (${bookBreakdown[0].count} orders)`
        : `Book Courier Sales (${bookBreakdown.length} books · ${eligibleDeliveries.length} orders)`;

    const referenceNumber = generateReferenceNumber("INC", todayDate);

    await applyBalanceDeltas(
      manager,
      computeTransactionDeltas({
        type: "income",
        amount: totalAmount,
        accountId: input.accountId,
      })
    );

    const createdTx = await txRepo.save(
      txRepo.create({
        referenceNumber,
        type: "income",
        title: txTitle,
        description: bookBreakdown
          .map((b) => `${b.title} (${b.labelCode}): ${b.count} × = ৳${fromCents(b.cents)}`)
          .join("; "),
        amount: totalAmount,
        transactionDate: todayDate,
        paymentMethod: input.paymentMethod as PaymentMethod,
        accountId: input.accountId,
        targetAccountId: null,
        categoryId: resolvedCategory?.id ?? null,
        partyName: "Book Courier Sales",
        notes:
          input.notes ||
          `Transferred from ${eligibleDeliveries.length} confirmed courier deliveries`,
        lineItems,
        createdById: actor.userId,
      })
    );

    const postedAt = new Date();
    for (const d of eligibleDeliveries) {
      d.incomePostedAt = postedAt;
      d.incomeTransactionId = createdTx.id;
    }
    await deliveryRepo.save(eligibleDeliveries);

    await recordAuditLog(manager, {
      actor,
      action: "CREATE",
      entityType: "Transaction",
      entityId: createdTx.id,
      summary: `Posted ৳${totalAmount} book courier earnings (${eligibleDeliveries.length} orders) to Main Income (${referenceNumber})`,
      newData: {
        referenceNumber,
        amount: totalAmount,
        deliveriesPosted: eligibleDeliveries.length,
        accountId: input.accountId,
      },
    });

    return {
      transaction: {
        id: createdTx.id,
        referenceNumber: createdTx.referenceNumber,
        amount: createdTx.amount,
        title: createdTx.title,
        transactionDate: createdTx.transactionDate,
      },
      postedDeliveriesCount: eligibleDeliveries.length,
      postedAmount: totalAmount,
      byBook: bookBreakdown.map((b) => ({
        bookId: b.bookId,
        labelCode: b.labelCode,
        title: b.title,
        count: b.count,
        amount: fromCents(b.cents),
      })),
    };
  });
}
