import { describe, expect, it } from "vitest";
import {
  matchBookBarcode,
  normalizeBdPhone,
} from "@/lib/books/label-matcher";
import {
  computeNextSerialCode,
  encodeCode128B,
  generateSerialBatch,
} from "@/lib/books/serial-generator";
import { bookSchema, studentSchema } from "@/lib/validations/schemas";

describe("Book barcode label matcher", () => {
  const books = [
    { id: "1", labelCode: "PHY-01", title: "Physics Part 1" },
    { id: "2", labelCode: "PHY-01-ADV", title: "Physics Advanced" },
    { id: "3", labelCode: "CHEM02", title: "Chemistry Part 2" },
  ];

  it("matches exact label code without serial", () => {
    const res = matchBookBarcode(" phy-01 ", books);
    expect(res).not.toBeNull();
    expect(res?.book.id).toBe("1");
    expect(res?.matchedLabel).toBe("PHY-01");
    expect(res?.serialCode).toBeNull();
  });

  it("matches delimiter-separated prefix + serial and picks longest prefix", () => {
    const res1 = matchBookBarcode("PHY-01-0042", books);
    expect(res1?.book.id).toBe("1");
    expect(res1?.serialCode).toBe("0042");

    const res2 = matchBookBarcode("phy-01-adv-0009", books);
    expect(res2?.book.id).toBe("2");
    expect(res2?.matchedLabel).toBe("PHY-01-ADV");
    expect(res2?.serialCode).toBe("0009");

    const res3 = matchBookBarcode("PHY-01/A123", books);
    expect(res3?.book.id).toBe("1");
    expect(res3?.serialCode).toBe("A123");
  });

  it("matches direct prefix + serial without delimiter", () => {
    const res = matchBookBarcode("CHEM020088", books);
    expect(res?.book.id).toBe("3");
    expect(res?.matchedLabel).toBe("CHEM02");
    expect(res?.serialCode).toBe("0088");
  });

  it("returns null for unknown barcodes", () => {
    expect(matchBookBarcode("BIO-99-001", books)).toBeNull();
    expect(matchBookBarcode("   ", books)).toBeNull();
  });
});

describe("BD mobile phone normalizer", () => {
  it("normalizes +880, 880, and formatted BD phone numbers", () => {
    expect(normalizeBdPhone("01711223344")).toBe("01711223344");
    expect(normalizeBdPhone("+880 1711-223344")).toBe("01711223344");
    expect(normalizeBdPhone("8801812345678")).toBe("01812345678");
  });

  it("rejects invalid mobile numbers", () => {
    expect(normalizeBdPhone("01112345678")).toBeNull();
    expect(normalizeBdPhone("017112233")).toBeNull();
  });
});

describe("Book and student validation schemas", () => {
  it("normalizes book labelCode to uppercase", () => {
    const parsed = bookSchema.parse({
      labelCode: " hsc-math-01 ",
      title: "Higher Math 1st Paper",
      weightKg: "0.75",
      unitPrice: "350.00",
      imageUpload: {
        fileName: "cover.png",
        mimeType: "image/png",
        fileSize: 1024,
        contentBase64: "iVBORw0KGgo=",
      },
    });
    expect(parsed.labelCode).toBe("HSC-MATH-01");
    expect(parsed.imageUpload?.mimeType).toBe("image/png");
  });

  it("allows empty labelCode for automatic BK-XXXX generation", () => {
    const parsed = bookSchema.parse({
      labelCode: "",
      title: "Biology 1st Paper",
    });
    expect(parsed.labelCode).toBe("");
  });

  it("computes sequential serial codes and Code 128B barcodes", () => {
    expect(computeNextSerialCode([], 0)).toBe("0001");
    expect(computeNextSerialCode(["0001", "0002"], 2)).toBe("0003");
    expect(computeNextSerialCode(["0001", "0005"], 2)).toBe("0006");

    const batch = generateSerialBatch({
      labelCode: "PHY-01",
      startNumber: 5,
      count: 3,
    });
    expect(batch.map((b) => b.fullBarcode)).toEqual([
      "PHY-01-0005",
      "PHY-01-0006",
      "PHY-01-0007",
    ]);

    const barcode = encodeCode128B("PHY-01-0005");
    expect(barcode.totalWidth).toBeGreaterThan(50);
    expect(barcode.bars.length).toBeGreaterThan(10);
  });

  it("validates student dispatch payload", () => {
    const parsed = studentSchema.safeParse({
      name: "Tariqul Islam",
      phone: "01711223344",
      email: "tariq@example.com",
      address: "House 14, Road 2, Dhanmondi, Dhaka",
      bookLabel: "hsc-math-01",
      codAmount: "0.00",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.bookLabel).toBe("HSC-MATH-01");
      expect(parsed.data.email).toBe("tariq@example.com");
    }
  });
});
