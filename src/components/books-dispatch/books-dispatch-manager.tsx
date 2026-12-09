"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  Barcode,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  ImagePlus,
  Link2,
  Mail,
  PackageCheck,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  Truck,
  Upload,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import type { CourierProviderId } from "@/lib/courier/types";
import type { CourierEarningsSummary } from "@/lib/books/earnings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { downloadDeliveryInvoicePdf } from "@/lib/pdf/voucher-pdf";
import {
  CourierEarningsCard,
  type SimpleAccountOption,
  type SimpleCategoryOption,
} from "./courier-earnings-card";
import { StudentCsvImportModal } from "./csv-import-modal";
import {
  DispatchReportsPanel,
  type BookDispatchReportPayload,
} from "./dispatch-reports-panel";
import type {
  BookRow,
  BookScanLogRow,
  DeliveryRow,
  StudentRow,
} from "./types";

type DispatchTabId = "scanner" | "books" | "students" | "deliveries" | "reports";

interface LastScanResult {
  ok: boolean;
  message: string;
  scannedBarcode: string;
  bookTitle?: string;
  bookLabel?: string;
  bookImageUrl?: string | null;
  availableStock?: number;
  studentName?: string | null;
  studentPhone?: string | null;
  trackingCode?: string | null;
  courierProvider?: string | null;
  dispatchAttempted?: boolean;
  dispatchSuccess?: boolean;
  timestamp: string;
}

function playBeep(kind: "stock" | "dispatched" | "error") {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (kind === "error") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.22);
    } else if (kind === "dispatched") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.18);
    } else {
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    }
  } catch {
    // Ignore audio context restrictions
  }
}

function deliveryStatusBadge(status: DeliveryRow["courierStatus"]) {
  switch (status) {
    case "booked":
    case "in_review":
      return <Badge variant="income">{status.replace("_", " ")}</Badge>;
    case "in_transit":
      return <Badge variant="info">In Transit</Badge>;
    case "delivered":
      return <Badge variant="income">Delivered</Badge>;
    case "api_failed":
      return <Badge variant="expense">API Failed</Badge>;
    case "cancelled":
      return <Badge variant="neutral">Cancelled</Badge>;
    default:
      return <Badge variant="warning">Pending API</Badge>;
  }
}

function studentStatusBadge(status: StudentRow["dispatchStatus"]) {
  switch (status) {
    case "pending":
      return <Badge variant="warning">Pending</Badge>;
    case "booked":
      return <Badge variant="info">Booked</Badge>;
    case "delivered":
      return <Badge variant="income">Delivered</Badge>;
    case "failed":
      return <Badge variant="expense">Failed</Badge>;
    case "cancelled":
      return <Badge variant="neutral">Cancelled</Badge>;
  }
}

export function BooksDispatchManager({
  initialBooks,
  initialScans,
  initialStudents,
  initialDeliveries,
  initialReport,
  initialEarnings,
  accounts = [],
  incomeCategories = [],
  companyName = "Mentorship Finance",
  tagline = "EdTech Accounting & Financial Management",
  activeCourierProvider,
  autoDispatchOnScan,
  courierConfigured,
}: {
  initialBooks: BookRow[];
  initialScans: BookScanLogRow[];
  initialStudents: StudentRow[];
  initialDeliveries: DeliveryRow[];
  initialReport: BookDispatchReportPayload;
  initialEarnings: CourierEarningsSummary;
  accounts?: SimpleAccountOption[];
  incomeCategories?: SimpleCategoryOption[];
  companyName?: string;
  tagline?: string;
  activeCourierProvider: CourierProviderId;
  autoDispatchOnScan: boolean;
  courierConfigured: boolean;
}) {
  const router = useRouter();
  const baseId = React.useId();
  const [activeTab, setActiveTab] = React.useState<DispatchTabId>("scanner");
  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});

  const [books, setBooks] = React.useState<BookRow[]>(initialBooks);
  const [scans, setScans] = React.useState<BookScanLogRow[]>(initialScans);
  const [students, setStudents] = React.useState<StudentRow[]>(initialStudents);
  const [deliveries, setDeliveries] =
    React.useState<DeliveryRow[]>(initialDeliveries);

  // POS Scanner state
  const scanInputRef = React.useRef<HTMLInputElement>(null);
  const lastScanGuardRef = React.useRef<{ code: string; at: number }>({
    code: "",
    at: 0,
  });
  const [barcodeInput, setBarcodeInput] = React.useState("");
  const [scanning, setScanning] = React.useState(false);
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [lastScanResult, setLastScanResult] =
    React.useState<LastScanResult | null>(null);
  const [matchingStock, setMatchingStock] = React.useState(false);

  // Book modal state
  const [bookModalOpen, setBookModalOpen] = React.useState(false);
  const [editingBook, setEditingBook] = React.useState<BookRow | null>(null);
  const [deletingBook, setDeletingBook] = React.useState<BookRow | null>(null);
  const [savingBook, setSavingBook] = React.useState(false);
  const [bookLabelCode, setBookLabelCode] = React.useState("");
  const [bookTitle, setBookTitle] = React.useState("");
  const [bookAuthor, setBookAuthor] = React.useState("");
  const [bookSubject, setBookSubject] = React.useState("");
  const [bookWeightKg, setBookWeightKg] = React.useState("0.50");
  const [bookUnitPrice, setBookUnitPrice] = React.useState("0.00");
  const [bookImageUrl, setBookImageUrl] = React.useState("");
  const [bookImageUpload, setBookImageUpload] = React.useState<{
    fileName: string;
    mimeType: "image/png" | "image/jpeg" | "image/webp";
    fileSize: number;
    contentBase64: string;
  } | null>(null);
  const [bookImagePreview, setBookImagePreview] = React.useState<string | null>(
    null
  );
  const [removeBookImage, setRemoveBookImage] = React.useState(false);
  const [previewingBook, setPreviewingBook] = React.useState<BookRow | null>(
    null
  );
  const [bookNotes, setBookNotes] = React.useState("");
  const [bookActive, setBookActive] = React.useState(true);

  // Student registration link modal state
  const [studentInviteModalOpen, setStudentInviteModalOpen] =
    React.useState(false);
  const [inviteDefaultBookId, setInviteDefaultBookId] = React.useState("");
  const [inviteExpiryDays, setInviteExpiryDays] = React.useState("30");
  const [generatedRegisterUrl, setGeneratedRegisterUrl] = React.useState("");
  const [copiedRegisterLink, setCopiedRegisterLink] = React.useState(false);
  const [generatingInvite, setGeneratingInvite] = React.useState(false);

  // Student modal state
  const [studentModalOpen, setStudentModalOpen] = React.useState(false);
  const [csvImportOpen, setCsvImportOpen] = React.useState(false);
  const [editingStudent, setEditingStudent] = React.useState<StudentRow | null>(
    null
  );
  const [deletingStudent, setDeletingStudent] =
    React.useState<StudentRow | null>(null);
  const [savingStudent, setSavingStudent] = React.useState(false);
  const [stCode, setStCode] = React.useState("");
  const [stName, setStName] = React.useState("");
  const [stPhone, setStPhone] = React.useState("");
  const [stAltPhone, setStAltPhone] = React.useState("");
  const [stEmail, setStEmail] = React.useState("");
  const [stAddress, setStAddress] = React.useState("");
  const [stDistrict, setStDistrict] = React.useState("");
  const [stThana, setStThana] = React.useState("");
  const [stBookLabel, setStBookLabel] = React.useState("");
  const [stCodAmount, setStCodAmount] = React.useState("0.00");
  const [stStatus, setStStatus] =
    React.useState<StudentRow["dispatchStatus"]>("pending");
  const [stNotes, setStNotes] = React.useState("");

  // Filters & Delivery inspection
  const [bookSearch, setBookSearch] = React.useState("");
  const [studentFilter, setStudentFilter] = React.useState("all");
  const [studentSearch, setStudentSearch] = React.useState("");
  const [deliveryFilter, setDeliveryFilter] = React.useState("all");
  const [deliverySearch, setDeliverySearch] = React.useState("");
  const [inspectingDelivery, setInspectingDelivery] =
    React.useState<DeliveryRow | null>(null);
  const [busyDeliveryId, setBusyDeliveryId] = React.useState<string | null>(
    null
  );

  // Courier earnings & Main Income posting state
  const [earnings, setEarnings] =
    React.useState<CourierEarningsSummary>(initialEarnings);
  const [accountList, setAccountList] =
    React.useState<SimpleAccountOption[]>(accounts);
  const [selectedIncomeAccountId, setSelectedIncomeAccountId] = React.useState(
    () => accounts[0]?.id ?? ""
  );
  const [selectedIncomeCategoryId, setSelectedIncomeCategoryId] = React.useState(
    () =>
      incomeCategories.find((c) => /book|sale/i.test(c.name))?.id ??
      incomeCategories[0]?.id ??
      ""
  );
  const [postingEarnings, setPostingEarnings] = React.useState(false);
  const [syncingAll, setSyncingAll] = React.useState(false);
  const [lastPostedTx, setLastPostedTx] = React.useState<{
    referenceNumber: string;
    amount: string;
  } | null>(null);

  React.useEffect(() => {
    if (activeTab === "scanner") {
      scanInputRef.current?.focus();
    }
  }, [activeTab]);

  async function refreshAll() {
    const [bRes, sRes, stRes, dRes, eRes, aRes] = await Promise.all([
      fetch("/api/books"),
      fetch("/api/books/scan?limit=50"),
      fetch("/api/students"),
      fetch("/api/deliveries"),
      fetch("/api/books/earnings"),
      fetch("/api/accounts"),
    ]);
    if (bRes.ok) {
      const bj = await bRes.json();
      setBooks(bj.books || []);
    }
    if (sRes.ok) {
      const sj = await sRes.json();
      setScans(sj.scans || []);
    }
    if (stRes.ok) {
      const stj = await stRes.json();
      setStudents(stj.students || []);
    }
    if (dRes.ok) {
      const dj = await dRes.json();
      setDeliveries(dj.deliveries || []);
    }
    if (eRes.ok) {
      const ej = await eRes.json();
      if (ej.earnings) setEarnings(ej.earnings);
    }
    if (aRes.ok) {
      const aj = await aRes.json();
      if (Array.isArray(aj.accounts)) setAccountList(aj.accounts);
    }
    router.refresh();
  }

  function selectTab(nextTab: DispatchTabId, focusTab = false) {
    setActiveTab(nextTab);
    if (focusTab) {
      tabRefs.current[nextTab]?.focus();
    }
  }

  function handleTabKeyDown(
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
    tabs: Array<{ id: DispatchTabId }>
  ) {
    let nextIndex = index;
    if (e.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft")
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") nextIndex = 0;
    else if (e.key === "End") nextIndex = tabs.length - 1;
    else return;
    e.preventDefault();
    selectTab(tabs[nextIndex].id, true);
  }

  async function handleScanSubmit(e: React.FormEvent) {
    e.preventDefault();
    const raw = barcodeInput.trim();
    if (!raw || scanning) return;

    // 1.5s anti-bounce guard for accidental double-trigger of identical barcode
    const now = Date.now();
    if (
      lastScanGuardRef.current.code === raw.toUpperCase() &&
      now - lastScanGuardRef.current.at < 1500
    ) {
      toast.warning("Ignored rapid duplicate scan (< 1.5s cooldown)");
      setBarcodeInput("");
      scanInputRef.current?.focus();
      return;
    }
    lastScanGuardRef.current = { code: raw.toUpperCase(), at: now };

    setScanning(true);
    try {
      const res = await fetch("/api/books/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barcode: raw }),
      });
      const json = await res.json();

      if (!res.ok) {
        if (soundEnabled) playBeep("error");
        const errMsg = json.error || "Scan failed";
        setLastScanResult({
          ok: false,
          message: errMsg,
          scannedBarcode: raw,
          timestamp: new Date().toLocaleTimeString(),
        });
        toast.error(errMsg);
        return;
      }

      if (soundEnabled) {
        playBeep(json.dispatchSuccess ? "dispatched" : json.dispatchAttempted ? "error" : "stock");
      }

      setLastScanResult({
        ok: true,
        message: json.message,
        scannedBarcode: json.effectiveBarcode || raw,
        bookTitle: json.book?.title,
        bookLabel: json.book?.labelCode,
        bookImageUrl: json.book?.imageUrl ?? null,
        availableStock: json.book?.availableStock,
        studentName: json.matchedStudent?.name ?? null,
        studentPhone: json.matchedStudent?.phone ?? null,
        trackingCode:
          json.delivery?.trackingCode || json.delivery?.consignmentId || null,
        courierProvider: json.courierProvider ?? null,
        dispatchAttempted: Boolean(json.dispatchAttempted),
        dispatchSuccess: Boolean(json.dispatchSuccess),
        timestamp: new Date().toLocaleTimeString(),
      });

      if (json.dispatchAttempted && !json.dispatchSuccess) {
        toast.warning(json.message);
      } else {
        toast.success(json.message);
      }

      await refreshAll();
    } finally {
      setBarcodeInput("");
      setScanning(false);
      setTimeout(() => scanInputRef.current?.focus(), 20);
    }
  }

  async function handleDispatchAvailableStock() {
    setMatchingStock(true);
    try {
      const res = await fetch("/api/books/dispatch-pending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to dispatch pending stock");
        return;
      }
      if (json.totalMatched === 0) {
        toast.info("No matching pairs found between available stock and pending students.");
      } else {
        toast.success(
          `Matched ${json.totalMatched} orders via ${String(json.provider).toUpperCase()}: ${json.successCount} booked, ${json.failedCount} failed.`
        );
      }
      await refreshAll();
    } finally {
      setMatchingStock(false);
    }
  }

  function openNewBookModal() {
    setEditingBook(null);
    setBookLabelCode("");
    setBookTitle("");
    setBookAuthor("");
    setBookSubject("");
    setBookWeightKg("0.50");
    setBookUnitPrice("0.00");
    setBookImageUrl("");
    setBookImageUpload(null);
    setBookImagePreview(null);
    setRemoveBookImage(false);
    setBookNotes("");
    setBookActive(true);
    setBookModalOpen(true);
  }

  function openEditBookModal(b: BookRow) {
    setEditingBook(b);
    setBookLabelCode(b.labelCode);
    setBookTitle(b.title);
    setBookAuthor(b.author || "");
    setBookSubject(b.subject || "");
    setBookWeightKg(b.weightKg || "0.50");
    setBookUnitPrice(b.unitPrice || "0.00");
    setBookImageUrl(b.imageUrl || "");
    setBookImageUpload(null);
    setBookImagePreview(b.imageUrl || null);
    setRemoveBookImage(false);
    setBookNotes(b.notes || "");
    setBookActive(b.isActive);
    setBookModalOpen(true);
  }

  async function handleBookImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      toast.error("Only PNG, JPG, or WEBP images are supported.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Book picture must be 5 MB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      setBookImageUpload({
        fileName: file.name,
        mimeType: file.type as "image/png" | "image/jpeg" | "image/webp",
        fileSize: file.size,
        contentBase64: base64,
      });
      setBookImagePreview(result);
      setRemoveBookImage(false);
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveBook(e: React.FormEvent) {
    e.preventDefault();
    setSavingBook(true);
    try {
      const url = editingBook ? `/api/books/${editingBook.id}` : "/api/books";
      const method = editingBook ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          labelCode: bookLabelCode,
          title: bookTitle,
          author: bookAuthor || null,
          subject: bookSubject || null,
          weightKg: bookWeightKg,
          unitPrice: bookUnitPrice,
          imageUrl: bookImageUrl || null,
          imageUpload: bookImageUpload,
          removeImage: removeBookImage,
          notes: bookNotes || null,
          isActive: bookActive,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to save book");
        return;
      }
      toast.success(editingBook ? "Book updated" : "Book registered");
      setBookModalOpen(false);
      await refreshAll();
    } finally {
      setSavingBook(false);
    }
  }

  async function handleGenerateStudentLink() {
    setGeneratingInvite(true);
    setCopiedRegisterLink(false);
    try {
      const res = await fetch("/api/students/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultBookId: inviteDefaultBookId || null,
          expiresInDays: Number(inviteExpiryDays) || 30,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to generate registration link");
        return;
      }
      setGeneratedRegisterUrl(json.registerUrl);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard
          .writeText(json.registerUrl)
          .catch(() => undefined);
        setCopiedRegisterLink(true);
        toast.success("Student registration link created & copied");
      } else {
        toast.success("Student registration link created");
      }
    } finally {
      setGeneratingInvite(false);
    }
  }

  async function handleCopyStudentLink() {
    if (!generatedRegisterUrl) return;
    await navigator.clipboard.writeText(generatedRegisterUrl);
    setCopiedRegisterLink(true);
    toast.success("Link copied to clipboard");
  }

  async function handleDeleteBook() {
    if (!deletingBook) return;
    setSavingBook(true);
    try {
      const res = await fetch(`/api/books/${deletingBook.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to delete book");
        return;
      }
      toast.success("Book deleted");
      setDeletingBook(null);
      await refreshAll();
    } finally {
      setSavingBook(false);
    }
  }

  function openNewStudentModal() {
    setEditingStudent(null);
    setStCode("");
    setStName("");
    setStPhone("");
    setStAltPhone("");
    setStEmail("");
    setStAddress("");
    setStDistrict("");
    setStThana("");
    setStBookLabel(books[0]?.labelCode || "");
    setStCodAmount("0.00");
    setStStatus("pending");
    setStNotes("");
    setStudentModalOpen(true);
  }

  function openEditStudentModal(s: StudentRow) {
    setEditingStudent(s);
    setStCode(s.studentCode || "");
    setStName(s.name);
    setStPhone(s.phone);
    setStAltPhone(s.altPhone || "");
    setStEmail(s.email || "");
    setStAddress(s.address);
    setStDistrict(s.district || "");
    setStThana(s.thana || "");
    setStBookLabel(s.bookLabel);
    setStCodAmount(s.codAmount || "0.00");
    setStStatus(s.dispatchStatus);
    setStNotes(s.notes || "");
    setStudentModalOpen(true);
  }

  async function handleSaveStudent(e: React.FormEvent) {
    e.preventDefault();
    setSavingStudent(true);
    try {
      const url = editingStudent
        ? `/api/students/${editingStudent.id}`
        : "/api/students";
      const method = editingStudent ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentCode: stCode || null,
          name: stName,
          phone: stPhone,
          altPhone: stAltPhone || null,
          email: stEmail || null,
          address: stAddress,
          district: stDistrict || null,
          thana: stThana || null,
          bookLabel: stBookLabel,
          codAmount: stCodAmount,
          dispatchStatus: stStatus,
          notes: stNotes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to save student");
        return;
      }
      toast.success(editingStudent ? "Student updated" : "Student added");
      setStudentModalOpen(false);
      await refreshAll();
    } finally {
      setSavingStudent(false);
    }
  }

  async function handleDeleteStudent() {
    if (!deletingStudent) return;
    setSavingStudent(true);
    try {
      const res = await fetch(`/api/students/${deletingStudent.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to delete student");
        return;
      }
      toast.success("Student deleted");
      setDeletingStudent(null);
      await refreshAll();
    } finally {
      setSavingStudent(false);
    }
  }

  async function handleRetryDelivery(d: DeliveryRow) {
    setBusyDeliveryId(d.id);
    try {
      const res = await fetch(`/api/deliveries/${d.id}/retry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Retry request failed");
        return;
      }
      if (json.result?.success) {
        toast.success(
          `Booked via ${String(json.result.provider).toUpperCase()} (Tracking: ${
            json.delivery?.trackingCode || json.delivery?.consignmentId || "OK"
          })`
        );
      } else {
        toast.error(json.result?.errorMessage || "Courier API still failing");
      }
      await refreshAll();
    } finally {
      setBusyDeliveryId(null);
    }
  }

  async function handleSyncDelivery(d: DeliveryRow) {
    setBusyDeliveryId(d.id);
    try {
      const res = await fetch(`/api/deliveries/${d.id}/sync-status`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Status sync failed");
        return;
      }
      toast.success(`Live courier status: ${json.rawCourierStatus}`);
      await refreshAll();
    } finally {
      setBusyDeliveryId(null);
    }
  }

  async function handleConfirmDelivered(d: DeliveryRow) {
    setBusyDeliveryId(d.id);
    try {
      const res = await fetch(`/api/deliveries/${d.id}/confirm-delivered`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to confirm delivery");
        return;
      }
      toast.success(`Delivery ${d.invoiceNo} confirmed delivered`);
      await refreshAll();
    } finally {
      setBusyDeliveryId(null);
    }
  }

  async function handleSyncAllDeliveries() {
    setSyncingAll(true);
    try {
      const res = await fetch("/api/deliveries/sync-all", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to sync deliveries");
        return;
      }
      toast.success(
        `Checked ${json.checkedCount} orders: ${json.newlyDeliveredCount} newly delivered.`
      );
      await refreshAll();
    } finally {
      setSyncingAll(false);
    }
  }

  async function handlePostEarningsToIncome(bookId?: string) {
    if (!selectedIncomeAccountId) {
      toast.error("Select a destination financial account first");
      return;
    }
    setPostingEarnings(true);
    try {
      const res = await fetch("/api/books/post-earnings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: selectedIncomeAccountId,
          categoryId: selectedIncomeCategoryId || null,
          bookId: bookId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to post earnings to Main Income");
        return;
      }
      setLastPostedTx({
        referenceNumber: json.transaction.referenceNumber,
        amount: json.postedAmount,
      });
      toast.success(
        `৳${Number(json.postedAmount).toLocaleString()} added to Main Income (${json.transaction.referenceNumber})`
      );
      await refreshAll();
    } finally {
      setPostingEarnings(false);
    }
  }

  async function handleSendDeliveryEmail(d: DeliveryRow) {
    setBusyDeliveryId(d.id);
    try {
      const res = await fetch(`/api/deliveries/${d.id}/email`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to send tracking email");
        return;
      }
      if (json.sent) {
        toast.success(`Tracking email sent to ${json.recipient}`);
      } else {
        toast.warning(json.reason || "Email skipped");
      }
    } finally {
      setBusyDeliveryId(null);
    }
  }

  const totalStock = books.reduce((sum, b) => sum + b.availableStock, 0);
  const totalReceived = books.reduce((sum, b) => sum + b.totalReceived, 0);
  const pendingStudentsCount = students.filter(
    (s) => s.dispatchStatus === "pending"
  ).length;
  const failedDeliveriesCount = deliveries.filter(
    (d) => d.courierStatus === "api_failed"
  ).length;

  const filteredBooks = books.filter((b) => {
    if (!bookSearch.trim()) return true;
    const q = bookSearch.trim().toLowerCase();
    return (
      b.labelCode.toLowerCase().includes(q) ||
      b.title.toLowerCase().includes(q) ||
      (b.subject || "").toLowerCase().includes(q)
    );
  });

  const filteredStudents = students.filter((s) => {
    if (studentFilter !== "all" && s.dispatchStatus !== studentFilter)
      return false;
    if (studentSearch.trim()) {
      const q = studentSearch.trim().toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.bookLabel.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        (s.studentCode || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredDeliveries = deliveries.filter((d) => {
    if (deliveryFilter !== "all" && d.courierStatus !== deliveryFilter)
      return false;
    if (deliverySearch.trim()) {
      const q = deliverySearch.trim().toLowerCase();
      return (
        d.invoiceNo.toLowerCase().includes(q) ||
        d.recipientName.toLowerCase().includes(q) ||
        d.recipientPhone.toLowerCase().includes(q) ||
        d.bookLabel.toLowerCase().includes(q) ||
        (d.trackingCode || "").toLowerCase().includes(q) ||
        (d.consignmentId || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const tabs: Array<{
    id: DispatchTabId;
    label: string;
    icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
    count?: number;
  }> = [
    { id: "scanner", label: "Scan Station", icon: Barcode },
    {
      id: "books",
      label: "Books",
      icon: BookOpen,
      count: books.length,
    },
    {
      id: "students",
      label: "Students",
      icon: Users,
      count: students.length,
    },
    {
      id: "deliveries",
      label: "Deliveries",
      icon: Truck,
      count: deliveries.length,
    },
    {
      id: "reports",
      label: "Reports",
      icon: BarChart3,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Books &amp; Dispatch
        </h1>
        <div className="flex items-center gap-2">
          <Badge variant={courierConfigured ? "income" : "warning"}>
            {activeCourierProvider.toUpperCase()}
            {courierConfigured ? " · Ready" : " · Setup Needed"}
          </Badge>
          <Link href="/settings">
            <Button type="button" variant="outline" size="sm">
              Settings
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Shortcuts */}
      <div className="no-print grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => selectTab("books")}
          className="text-left rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 cursor-pointer"
        >
          <Card className="h-full transition-colors hover:border-brand-300 hover:bg-brand-50/20">
            <CardContent className="p-4 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500">In Stock</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {totalStock}
                </p>
                <p className="text-xs text-slate-500">{totalReceived} scanned</p>
              </div>
              <BookOpen className="h-5 w-5 shrink-0 text-brand-700" aria-hidden="true" />
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => {
            setStudentFilter("pending");
            selectTab("students");
          }}
          className="text-left rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 cursor-pointer"
        >
          <Card className="h-full transition-colors hover:border-amber-300 hover:bg-amber-50/20">
            <CardContent className="p-4 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500">Pending Queue</p>
                <p className="mt-1 text-2xl font-bold text-amber-700">
                  {pendingStudentsCount}
                </p>
                <p className="text-xs text-slate-500">Awaiting dispatch</p>
              </div>
              <Users className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => {
            setDeliveryFilter("all");
            selectTab("deliveries");
          }}
          className="text-left rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 cursor-pointer"
        >
          <Card className="h-full transition-colors hover:border-emerald-300 hover:bg-emerald-50/20">
            <CardContent className="p-4 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500">Deliveries</p>
                <p className="mt-1 text-2xl font-bold text-emerald-700">
                  {deliveries.length}
                </p>
                <p className="text-xs text-slate-500">
                  {Number(earnings.totalUnpostedAmount) > 0
                    ? `৳${Number(earnings.totalUnpostedAmount).toLocaleString()} earned ready`
                    : `Auto-dispatch ${autoDispatchOnScan ? "ON" : "OFF"}`}
                </p>
              </div>
              <PackageCheck
                className="h-5 w-5 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
            </CardContent>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => {
            setDeliveryFilter(failedDeliveriesCount > 0 ? "api_failed" : "all");
            selectTab("deliveries");
          }}
          className="text-left rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 cursor-pointer"
        >
          <Card className="h-full transition-colors hover:border-rose-300 hover:bg-rose-50/20">
            <CardContent className="p-4 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500">API Failed</p>
                <p
                  className={`mt-1 text-2xl font-bold ${
                    failedDeliveriesCount > 0 ? "text-rose-700" : "text-slate-900"
                  }`}
                >
                  {failedDeliveriesCount}
                </p>
                <p className="text-xs text-slate-500">
                  {failedDeliveriesCount > 0 ? "Tap to retry" : "All clear"}
                </p>
              </div>
              <AlertTriangle
                className={`h-5 w-5 shrink-0 ${
                  failedDeliveriesCount > 0 ? "text-rose-600" : "text-slate-400"
                }`}
                aria-hidden="true"
              />
            </CardContent>
          </Card>
        </button>
      </div>

      {/* Accessible Tablist */}
      <div className="no-print border-b border-slate-200 bg-white rounded-t-xl px-2 sm:px-4">
        <div
          role="tablist"
          aria-label="Books and dispatch workspace"
          className="flex overflow-x-auto gap-1"
        >
          {tabs.map((tab, idx) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`${baseId}-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => selectTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx, tabs)}
                className={`relative flex-none inline-flex items-center gap-2 px-3.5 py-3 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isSelected
                    ? "text-brand-800 after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-brand-700"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {typeof tab.count === "number" ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none ${
                      isSelected
                        ? "bg-brand-100 text-brand-800"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: POS SCAN STATION */}
      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-scanner`}
        hidden={activeTab !== "scanner"}
        className="space-y-6"
      >
        {!courierConfigured ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
            <span>
              <strong>{activeCourierProvider.toUpperCase()}</strong> API key missing — scans update stock only until configured.
            </span>
            <Link href="/settings">
              <Button type="button" size="sm" variant="outline">
                Setup API
              </Button>
            </Link>
          </div>
        ) : null}

        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2">
                <Barcode className="h-5 w-5 text-brand-700" aria-hidden="true" />
                POS Barcode Scanner
              </CardTitle>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-pressed={soundEnabled}
                  onClick={() => setSoundEnabled((v) => !v)}
                >
                  {soundEnabled ? (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  )}
                  {soundEnabled ? "Sound On" : "Muted"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={matchingStock}
                  onClick={() => void handleDispatchAvailableStock()}
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {matchingStock ? "Matching..." : "Match Stock"}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleScanSubmit} className="flex flex-col sm:flex-row gap-2.5">
              <div className="flex-1">
                <Label htmlFor="pos-barcode-input" className="visually-hidden">
                  Book Label or Barcode
                </Label>
                <Input
                  ref={scanInputRef}
                  id="pos-barcode-input"
                  name="barcode"
                  type="text"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="send"
                  placeholder="Scan barcode or type code (e.g. PHY-01-0001)..."
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  className="h-12 font-mono text-base"
                />
              </div>
              <Button
                type="submit"
                disabled={scanning || !barcodeInput.trim()}
                className="h-12 w-full sm:w-auto px-6"
              >
                {scanning ? "Scanning..." : "Scan"}
              </Button>
            </form>

            {/* Live Feedback Region */}
            <div role="status" aria-live="polite">
              {lastScanResult ? (
                <div
                  className={`rounded-xl border p-4 ${
                    !lastScanResult.ok
                      ? "border-rose-300 bg-rose-50 text-rose-900"
                      : lastScanResult.dispatchAttempted &&
                        !lastScanResult.dispatchSuccess
                      ? "border-amber-300 bg-amber-50 text-amber-900"
                      : "border-emerald-300 bg-emerald-50 text-emerald-900"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      {lastScanResult.bookImageUrl ? (
                        <Image
                          src={lastScanResult.bookImageUrl}
                          alt={lastScanResult.bookTitle || "Scanned book cover"}
                          width={48}
                          height={64}
                          unoptimized
                          className="h-16 w-12 shrink-0 rounded-md border border-black/10 bg-white object-cover shadow-xs"
                        />
                      ) : lastScanResult.ok ? (
                        <CheckCircle2
                          className="h-5 w-5 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className="h-5 w-5 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <div>
                        <p className="font-semibold text-sm">
                          {lastScanResult.message}
                        </p>
                        <p className="text-xs mt-1 opacity-85 font-mono">
                          Scanned: {lastScanResult.scannedBarcode}
                          {lastScanResult.bookLabel
                            ? ` · Book: ${lastScanResult.bookTitle} (${lastScanResult.bookLabel})`
                            : ""}
                          {typeof lastScanResult.availableStock === "number"
                            ? ` · Available Stock: ${lastScanResult.availableStock}`
                            : ""}
                          {lastScanResult.studentName
                            ? ` · Student: ${lastScanResult.studentName} (${lastScanResult.studentPhone})`
                            : ""}
                          {lastScanResult.trackingCode
                            ? ` · Tracking: ${lastScanResult.trackingCode}`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs opacity-75">
                      {lastScanResult.timestamp}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {/* Recent Scans Log */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Recent Scans</CardTitle>
          </CardHeader>
          <CardContent>
            {scans.length === 0 ? (
              <EmptyState
                icon={Barcode}
                title="No scans yet"
                description="Scan a book barcode above to update stock."
              />
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-label="Recent barcode scan logs"
                className="overflow-x-auto"
              >
                <table className="w-full text-sm text-left">
                  <caption className="visually-hidden">
                    Recent barcode scans and dispatch actions
                  </caption>
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th scope="col" className="py-2.5 pr-4">Time</th>
                      <th scope="col" className="py-2.5 pr-4">Barcode</th>
                      <th scope="col" className="py-2.5 pr-4">Book</th>
                      <th scope="col" className="py-2.5 pr-4">Result</th>
                      <th scope="col" className="py-2.5">By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {scans.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-4 text-xs text-slate-500 whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-slate-900">
                          {log.scannedBarcode}
                          {log.serialCode ? (
                            <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-normal text-slate-600">
                              #{log.serialCode}
                            </span>
                          ) : null}
                        </td>
                        <td className="py-2.5 pr-4">
                          <Link
                            href={`/books-dispatch/books/${log.bookId}`}
                            className="font-medium text-brand-700 hover:underline"
                          >
                            {log.book?.title || log.matchedLabel}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-4">
                          {log.actionType === "auto_dispatched" ? (
                            log.deliveryId ? (
                              <Link href={`/books-dispatch/deliveries/${log.deliveryId}`}>
                                <Badge variant="income">Dispatched ↗</Badge>
                              </Link>
                            ) : (
                              <Badge variant="income">Dispatched</Badge>
                            )
                          ) : (
                            <Badge variant="info">In Stock</Badge>
                          )}
                        </td>
                        <td className="py-2.5 text-xs text-slate-600">
                          {log.scannedByName || "System"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* TAB 2: BOOKS & STOCK */}
      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-books`}
        hidden={activeTab !== "books"}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Input
            type="search"
            placeholder="Search book title, code, subject..."
            value={bookSearch}
            onChange={(e) => setBookSearch(e.target.value)}
            className="w-72"
            aria-label="Search books"
          />
          <Button type="button" onClick={openNewBookModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Book
          </Button>
        </div>

        <Card>
          <CardContent className="p-0">
            {filteredBooks.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={BookOpen}
                  title="No books found"
                  description="Add a book label to start tracking stock."
                  action={
                    books.length === 0 ? (
                      <Button type="button" onClick={openNewBookModal}>
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Add Book
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-label="Books and stock inventory"
                className="overflow-x-auto"
              >
                <table className="w-full text-sm text-left">
                  <caption className="visually-hidden">
                    Book labels and inventory counts
                  </caption>
                  <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase text-slate-500">
                    <tr>
                      <th scope="col" className="px-4 py-3">Book</th>
                      <th scope="col" className="px-4 py-3 text-right">Received</th>
                      <th scope="col" className="px-4 py-3 text-right">In Stock</th>
                      <th scope="col" className="px-4 py-3 text-right">Sent</th>
                      <th scope="col" className="px-4 py-3 text-right">Queue</th>
                      <th scope="col" className="px-4 py-3">Status</th>
                      <th scope="col" className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBooks.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {b.imageUrl ? (
                              <button
                                type="button"
                                onClick={() => setPreviewingBook(b)}
                                aria-label={`Preview picture of ${b.title}`}
                                className="shrink-0 rounded-md overflow-hidden border border-slate-200 bg-white hover:ring-2 hover:ring-brand-500 cursor-pointer"
                              >
                                <Image
                                  src={b.imageUrl}
                                  alt={b.title}
                                  width={36}
                                  height={48}
                                  unoptimized
                                  className="h-12 w-9 object-cover"
                                />
                              </button>
                            ) : (
                              <div className="flex h-12 w-9 shrink-0 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 text-slate-400">
                                <BookOpen className="h-4 w-4" aria-hidden="true" />
                              </div>
                            )}
                            <div>
                              <Link
                                href={`/books-dispatch/books/${b.id}`}
                                className="font-medium text-brand-700 hover:underline"
                              >
                                {b.title}
                              </Link>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                <span className="rounded bg-brand-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-brand-800">
                                  {b.labelCode}
                                </span>
                                {b.author ? <span>{b.author} ·</span> : null}
                                {b.subject ? (
                                  <span>{b.subject} · {b.weightKg} kg</span>
                                ) : (
                                  <span>{b.weightKg} kg</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          {b.totalReceived}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                          {b.availableStock}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-emerald-700">
                          {b.dispatchedCount}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-amber-700">
                          {b.pendingStudentsCount}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={b.isActive ? "income" : "neutral"}>
                            {b.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Link href={`/books-dispatch/books/${b.id}`}>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`View details for ${b.title}`}
                                title="Book Detail & Stock History"
                              >
                                <Eye className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </Link>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${b.title}`}
                              onClick={() => openEditBookModal(b)}
                            >
                              <Edit3 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${b.title}`}
                              onClick={() => setDeletingBook(b)}
                              className="text-rose-600 hover:text-rose-700"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* TAB 3: STUDENTS QUEUE */}
      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-students`}
        hidden={activeTab !== "students"}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="search"
              placeholder="Search students..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              className="w-64"
              aria-label="Search students"
            />
            <Select
              value={studentFilter}
              onChange={(e) => setStudentFilter(e.target.value)}
              className="w-36"
              aria-label="Filter students by dispatch status"
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="booked">Booked</option>
              <option value="delivered">Delivered</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setGeneratedRegisterUrl("");
                setCopiedRegisterLink(false);
                setStudentInviteModalOpen(true);
              }}
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              Registration Link
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCsvImportOpen(true)}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Import CSV
            </Button>
            <Button type="button" onClick={openNewStudentModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Student
            </Button>
          </div>
        </div>

        <Card>
          <CardContent className="p-0">
            {filteredStudents.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Users}
                  title="No students found"
                  description="Add a student or import a CSV list."
                />
              </div>
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-label="Students book dispatch queue"
                className="overflow-x-auto"
              >
                <table className="w-full text-sm text-left">
                  <caption className="visually-hidden">
                    Students and assigned book labels
                  </caption>
                  <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase text-slate-500">
                    <tr>
                      <th scope="col" className="px-4 py-3">Student</th>
                      <th scope="col" className="px-4 py-3">Contact</th>
                      <th scope="col" className="px-4 py-3">Address</th>
                      <th scope="col" className="px-4 py-3">Book</th>
                      <th scope="col" className="px-4 py-3 text-right">COD</th>
                      <th scope="col" className="px-4 py-3">Status</th>
                      <th scope="col" className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <Link
                            href={`/books-dispatch/students/${s.id}`}
                            className="font-medium text-brand-700 hover:underline"
                          >
                            {s.name}
                          </Link>
                          {s.studentCode ? (
                            <p className="text-xs font-mono text-slate-500">
                              {s.studentCode}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">
                          {s.phone}
                          {s.email ? (
                            <span className="block font-sans text-[11px] text-slate-500 truncate max-w-[160px]">
                              {s.email}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 max-w-xs text-xs text-slate-600">
                          {s.address}
                          {s.thana || s.district
                            ? ` (${[s.thana, s.district].filter(Boolean).join(", ")})`
                            : ""}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-bold text-brand-800">
                          {s.bookLabel}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs">
                          {Number(s.codAmount || "0").toFixed(0)}
                        </td>
                        <td className="px-4 py-3">
                          {studentStatusBadge(s.dispatchStatus)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Link href={`/books-dispatch/students/${s.id}`}>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`View details for ${s.name}`}
                                title="Student Detail & Deliveries"
                              >
                                <Eye className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </Link>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${s.name}`}
                              onClick={() => openEditStudentModal(s)}
                            >
                              <Edit3 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${s.name}`}
                              onClick={() => setDeletingStudent(s)}
                              className="text-rose-600 hover:text-rose-700"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* TAB 4: DELIVERIES */}
      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-deliveries`}
        hidden={activeTab !== "deliveries"}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="search"
              placeholder="Search invoice, tracking, student..."
              value={deliverySearch}
              onChange={(e) => setDeliverySearch(e.target.value)}
              className="w-64"
              aria-label="Search deliveries"
            />
            <Select
              value={deliveryFilter}
              onChange={(e) => setDeliveryFilter(e.target.value)}
              className="w-44"
              aria-label="Filter deliveries by status"
            >
              <option value="all">All Statuses</option>
              <option value="booked">Booked</option>
              <option value="in_review">In Review</option>
              <option value="in_transit">In Transit</option>
              <option value="delivered">Delivered</option>
              <option value="api_failed">API Failed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            {earnings.inTransitCount > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={syncingAll}
                onClick={() => void handleSyncAllDeliveries()}
              >
                <RefreshCw
                  className={`h-4 w-4 ${syncingAll ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                {syncingAll ? "Syncing..." : "Sync Courier"}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refreshAll()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        </div>

        <CourierEarningsCard
          earnings={earnings}
          accounts={accountList}
          incomeCategories={incomeCategories}
          selectedAccountId={selectedIncomeAccountId}
          selectedCategoryId={selectedIncomeCategoryId}
          onAccountChange={setSelectedIncomeAccountId}
          onCategoryChange={setSelectedIncomeCategoryId}
          posting={postingEarnings}
          syncingAll={syncingAll}
          lastPostedTx={lastPostedTx}
          onSyncAll={() => void handleSyncAllDeliveries()}
          onPostToIncome={(bookId) => void handlePostEarningsToIncome(bookId)}
        />

        <Card>
          <CardContent className="p-0">
            {filteredDeliveries.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Truck}
                  title="No deliveries yet"
                  description="Deliveries appear here when scanned books match students."
                />
              </div>
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-label="Courier delivery records"
                className="overflow-x-auto"
              >
                <table className="w-full text-sm text-left">
                  <caption className="visually-hidden">
                    Courier deliveries and tracking numbers
                  </caption>
                  <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase text-slate-500">
                    <tr>
                      <th scope="col" className="px-4 py-3">Invoice</th>
                      <th scope="col" className="px-4 py-3">Recipient</th>
                      <th scope="col" className="px-4 py-3">Book</th>
                      <th scope="col" className="px-4 py-3">Courier &amp; Tracking</th>
                      <th scope="col" className="px-4 py-3">Status</th>
                      <th scope="col" className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDeliveries.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                          <Link
                            href={`/books-dispatch/deliveries/${d.id}`}
                            className="text-brand-700 hover:underline"
                          >
                            {d.invoiceNo}
                          </Link>
                          <span className="block text-[11px] font-normal text-slate-500">
                            {new Date(d.createdAt).toLocaleDateString()}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            href={`/books-dispatch/students/${d.studentId}`}
                            className="font-medium text-slate-900 hover:text-brand-700 hover:underline"
                          >
                            {d.recipientName}
                          </Link>
                          <p className="text-xs font-mono text-slate-500">
                            {d.recipientPhone}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            href={`/books-dispatch/books/${d.bookId}`}
                            className="font-mono text-xs font-bold text-brand-800 hover:underline"
                          >
                            {d.bookLabel}
                          </Link>
                          {d.scannedBarcode &&
                          d.scannedBarcode !== d.bookLabel ? (
                            <p className="font-mono text-[11px] text-slate-500">
                              {d.scannedBarcode}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="neutral">
                              {d.courierProvider.toUpperCase()}
                            </Badge>
                            <span className="font-mono text-xs text-slate-700">
                              {d.trackingCode || d.consignmentId || "—"}
                            </span>
                          </div>
                          {d.errorMessage ? (
                            <p className="font-sans text-[11px] text-rose-600 mt-0.5 max-w-xs truncate">
                              {d.errorMessage}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1">
                            {deliveryStatusBadge(d.courierStatus)}
                            {d.incomePostedAt ? (
                              <Badge variant="neutral" className="text-[10px]">
                                Posted ✓
                              </Badge>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {d.courierStatus === "api_failed" ||
                            d.courierStatus === "pending_api" ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={busyDeliveryId === d.id}
                                onClick={() => void handleRetryDelivery(d)}
                              >
                                <RotateCcw
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                Retry
                              </Button>
                            ) : (
                              <>
                                {d.courierStatus !== "delivered" &&
                                d.courierStatus !== "cancelled" ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    disabled={busyDeliveryId === d.id}
                                    aria-label={`Confirm delivered for ${d.invoiceNo}`}
                                    title="Confirm Delivered"
                                    onClick={() => void handleConfirmDelivered(d)}
                                  >
                                    <CheckCircle2
                                      className="h-4 w-4 text-emerald-600"
                                      aria-hidden="true"
                                    />
                                  </Button>
                                ) : null}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  disabled={busyDeliveryId === d.id}
                                  aria-label={`Sync status for ${d.invoiceNo}`}
                                  title="Sync Courier Status"
                                  onClick={() => void handleSyncDelivery(d)}
                                >
                                  <RefreshCw
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </Button>
                              </>
                            )}
                            <Link href={`/books-dispatch/deliveries/${d.id}`}>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                aria-label={`Open invoice & details for ${d.invoiceNo}`}
                                title="Delivery Detail & Printable Invoice"
                              >
                                <FileText className="h-4 w-4 text-brand-700" aria-hidden="true" />
                              </Button>
                            </Link>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              aria-label={`Download PDF invoice for ${d.invoiceNo}`}
                              title="Download PDF Invoice"
                              onClick={() =>
                                void downloadDeliveryInvoicePdf({
                                  invoiceNo: d.invoiceNo,
                                  createdAt: d.createdAt,
                                  courierProvider: d.courierProvider,
                                  courierStatus: d.courierStatus,
                                  consignmentId: d.consignmentId,
                                  trackingCode: d.trackingCode,
                                  recipientName: d.recipientName,
                                  recipientPhone: d.recipientPhone,
                                  recipientAddress: d.recipientAddress,
                                  bookTitle: d.book?.title || d.bookLabel,
                                  bookLabel: d.bookLabel,
                                  scannedBarcode: d.scannedBarcode,
                                  codAmount: d.codAmount,
                                  companyName,
                                  tagline,
                                })
                              }
                            >
                              <Download className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={busyDeliveryId === d.id}
                              aria-label={`Email tracking link for ${d.invoiceNo}`}
                              title={
                                d.student?.email
                                  ? `Send tracking email to ${d.student.email}`
                                  : "Send tracking email to student"
                              }
                              onClick={() => void handleSendDeliveryEmail(d)}
                            >
                              <Mail className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              aria-label={`Inspect API logs for ${d.invoiceNo}`}
                              title="Inspect API Payload"
                              onClick={() => setInspectingDelivery(d)}
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* TAB 5: SUMMARY REPORTS */}
      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-reports`}
        hidden={activeTab !== "reports"}
        className="space-y-5"
      >
        <div className="no-print">
          <CourierEarningsCard
            earnings={earnings}
            accounts={accountList}
            incomeCategories={incomeCategories}
            selectedAccountId={selectedIncomeAccountId}
            selectedCategoryId={selectedIncomeCategoryId}
            onAccountChange={setSelectedIncomeAccountId}
            onCategoryChange={setSelectedIncomeCategoryId}
            posting={postingEarnings}
            syncingAll={syncingAll}
            lastPostedTx={lastPostedTx}
            onSyncAll={() => void handleSyncAllDeliveries()}
            onPostToIncome={(bookId) => void handlePostEarningsToIncome(bookId)}
          />
        </div>
        <DispatchReportsPanel
          initialReport={initialReport}
          companyName={companyName}
          tagline={tagline}
        />
      </div>

      {/* Add/Edit Book Modal */}
      <ModalDialog
        open={bookModalOpen}
        onClose={() => setBookModalOpen(false)}
        title={editingBook ? "Edit Book Label" : "Register New Book Label"}
        description="The Label Code is used as the barcode prefix when scanning incoming books."
      >
        <form onSubmit={handleSaveBook} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="bk-label">
                Label / SKU Code (Optional — Auto if blank)
              </Label>
              <Input
                id="bk-label"
                placeholder="Auto (e.g. BK-0001) or HSC-PHY-01"
                value={bookLabelCode}
                onChange={(e) => setBookLabelCode(e.target.value.toUpperCase())}
                className="font-mono uppercase"
              />
            </div>
            <div>
              <Label htmlFor="bk-subject">Subject / Batch</Label>
              <Input
                id="bk-subject"
                placeholder="e.g. Physics 1st Paper"
                value={bookSubject}
                onChange={(e) => setBookSubject(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="bk-title" required>
                Book Title
              </Label>
              <Input
                id="bk-title"
                required
                placeholder="e.g. HSC Physics Mastery Book"
                value={bookTitle}
                onChange={(e) => setBookTitle(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="bk-author">Author Name</Label>
              <Input
                id="bk-author"
                placeholder="e.g. Zahidul Islam"
                value={bookAuthor}
                onChange={(e) => setBookAuthor(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="bk-weight" required>
                Weight (kg)
              </Label>
              <Input
                id="bk-weight"
                required
                inputMode="decimal"
                value={bookWeightKg}
                onChange={(e) => setBookWeightKg(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="bk-price">Unit Price (৳)</Label>
              <Input
                id="bk-price"
                inputMode="decimal"
                value={bookUnitPrice}
                onChange={(e) => setBookUnitPrice(e.target.value)}
              />
            </div>
          </div>

          {/* Book Cover Picture */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Label htmlFor="bk-picture">Book Cover Picture</Label>
                <p className="text-xs text-slate-500">
                  PNG, JPG, or WEBP (max 5 MB). Shown in inventory and on POS scan.
                </p>
              </div>
              {bookImagePreview ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-rose-600 hover:text-rose-700"
                  onClick={() => {
                    setBookImagePreview(null);
                    setBookImageUpload(null);
                    setBookImageUrl("");
                    setRemoveBookImage(true);
                  }}
                >
                  Remove
                </Button>
              ) : null}
            </div>
            <div className="flex items-center gap-4">
              {bookImagePreview ? (
                <Image
                  src={bookImagePreview}
                  alt={bookTitle || "Book cover preview"}
                  width={64}
                  height={84}
                  unoptimized
                  className="h-21 w-16 shrink-0 rounded-lg border border-slate-200 bg-white object-cover shadow-xs"
                />
              ) : (
                <div className="flex h-21 w-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-slate-400">
                  <ImagePlus className="h-5 w-5" aria-hidden="true" />
                </div>
              )}
              <div className="flex-1 space-y-2">
                <input
                  id="bk-picture"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleBookImageSelect}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-100"
                />
                <Input
                  id="bk-image-url"
                  type="url"
                  placeholder="Or paste an image URL (https://...)"
                  value={bookImageUrl}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBookImageUrl(v);
                    if (v.trim()) {
                      setBookImageUpload(null);
                      setBookImagePreview(v.trim());
                      setRemoveBookImage(false);
                    }
                  }}
                  aria-label="Or paste external book image URL"
                  className="h-8 text-xs"
                />
              </div>
            </div>
          </div>

          <div>
            <Label htmlFor="bk-notes">Notes</Label>
            <Textarea
              id="bk-notes"
              rows={2}
              value={bookNotes}
              onChange={(e) => setBookNotes(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              id="bk-active"
              type="checkbox"
              checked={bookActive}
              onChange={(e) => setBookActive(e.target.checked)}
              className="h-4 w-4 accent-brand-700"
            />
            <label htmlFor="bk-active" className="text-sm text-slate-700">
              Active for POS barcode scanning
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setBookModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={savingBook}>
              {savingBook ? "Saving..." : "Save Book"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Add/Edit Student Modal */}
      <ModalDialog
        open={studentModalOpen}
        onClose={() => setStudentModalOpen(false)}
        title={editingStudent ? "Edit Student Record" : "Add Student to Dispatch Queue"}
        description="When a book with the matching label is scanned, a courier order is created for this student."
      >
        <form onSubmit={handleSaveStudent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="st-name" required>
                Student Name
              </Label>
              <Input
                id="st-name"
                required
                autoComplete="name"
                value={stName}
                onChange={(e) => setStName(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="st-code">Student ID / Roll</Label>
              <Input
                id="st-code"
                placeholder="Optional"
                value={stCode}
                onChange={(e) => setStCode(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="st-phone" required>
                Mobile (11-digit BD)
              </Label>
              <Input
                id="st-phone"
                required
                type="tel"
                autoComplete="tel"
                placeholder="017XXXXXXXX"
                value={stPhone}
                onChange={(e) => setStPhone(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="st-alt-phone">Alternative Phone</Label>
              <Input
                id="st-alt-phone"
                type="tel"
                placeholder="Optional"
                value={stAltPhone}
                onChange={(e) => setStAltPhone(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="st-email">
                Student Email (Auto Tracking Link &amp; Invoice)
              </Label>
              <Input
                id="st-email"
                type="email"
                autoComplete="email"
                placeholder="student@gmail.com (optional — receives courier tracking link)"
                value={stEmail}
                onChange={(e) => setStEmail(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="st-address" required>
              Full Delivery Address
            </Label>
            <Textarea
              id="st-address"
              required
              rows={2}
              autoComplete="street-address"
              placeholder="House, Road, Area, Thana, District"
              value={stAddress}
              onChange={(e) => setStAddress(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="st-district">District / City</Label>
              <Input
                id="st-district"
                placeholder="e.g. Dhaka"
                value={stDistrict}
                onChange={(e) => setStDistrict(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="st-thana">Thana / Area</Label>
              <Input
                id="st-thana"
                placeholder="e.g. Mirpur"
                value={stThana}
                onChange={(e) => setStThana(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="st-book-label" required>
                Book Label Code
              </Label>
              <Input
                id="st-book-label"
                list="registered-book-labels"
                required
                placeholder="e.g. HSC-PHY-01"
                value={stBookLabel}
                onChange={(e) => setStBookLabel(e.target.value.toUpperCase())}
                className="font-mono uppercase"
              />
              <datalist id="registered-book-labels">
                {books.map((b) => (
                  <option key={b.id} value={b.labelCode}>
                    {b.title}
                  </option>
                ))}
              </datalist>
            </div>
            <div>
              <Label htmlFor="st-cod">COD Amount (৳)</Label>
              <Input
                id="st-cod"
                inputMode="decimal"
                value={stCodAmount}
                onChange={(e) => setStCodAmount(e.target.value)}
              />
            </div>
          </div>
          {editingStudent ? (
            <div>
              <Label htmlFor="st-status">Dispatch Status</Label>
              <Select
                id="st-status"
                value={stStatus}
                onChange={(e) =>
                  setStStatus(e.target.value as StudentRow["dispatchStatus"])
                }
              >
                <option value="pending">Pending</option>
                <option value="booked">Booked</option>
                <option value="delivered">Delivered</option>
                <option value="failed">Failed</option>
                <option value="cancelled">Cancelled</option>
              </Select>
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStudentModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={savingStudent}>
              {savingStudent ? "Saving..." : "Save Student"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Bulk CSV Import Modal */}
      <StudentCsvImportModal
        open={csvImportOpen}
        onClose={() => setCsvImportOpen(false)}
        onImported={refreshAll}
      />

      {/* Delivery Payload Inspection Modal */}
      <ModalDialog
        open={Boolean(inspectingDelivery)}
        onClose={() => setInspectingDelivery(null)}
        title={`Delivery Log: ${inspectingDelivery?.invoiceNo || ""}`}
        description="Full courier API request & response payload"
        maxWidthClass="w-[min(95vw,680px)]"
      >
        {inspectingDelivery ? (
          <div className="space-y-4 text-xs">
            {inspectingDelivery.errorMessage ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800">
                <strong>Error:</strong> {inspectingDelivery.errorMessage}
              </div>
            ) : null}
            <div>
              <p className="font-semibold text-slate-700 mb-1">
                API Request Payload ({inspectingDelivery.courierProvider.toUpperCase()})
              </p>
              <pre className="rounded-lg bg-slate-900 p-3 text-slate-100 overflow-x-auto">
                {JSON.stringify(inspectingDelivery.apiRequestPayload, null, 2)}
              </pre>
            </div>
            <div>
              <p className="font-semibold text-slate-700 mb-1">
                API Response Payload
              </p>
              <pre className="rounded-lg bg-slate-900 p-3 text-slate-100 overflow-x-auto">
                {JSON.stringify(inspectingDelivery.apiResponsePayload, null, 2)}
              </pre>
            </div>
          </div>
        ) : null}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deletingBook)}
        title="Delete Book Label"
        description={`Delete "${deletingBook?.title}" (${deletingBook?.labelCode})?`}
        confirmLabel="Delete"
        isLoading={savingBook}
        onConfirm={handleDeleteBook}
        onCancel={() => setDeletingBook(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingStudent)}
        title="Delete Student"
        description={`Remove "${deletingStudent?.name}" (${deletingStudent?.phone}) from the queue?`}
        confirmLabel="Delete"
        isLoading={savingStudent}
        onConfirm={handleDeleteStudent}
        onCancel={() => setDeletingStudent(null)}
      />

      {/* Book Picture Lightbox Modal */}
      <ModalDialog
        open={Boolean(previewingBook)}
        onClose={() => setPreviewingBook(null)}
        title={previewingBook?.title || "Book Picture"}
        description={
          previewingBook
            ? `${previewingBook.labelCode}${
                previewingBook.author ? ` · Author: ${previewingBook.author}` : ""
              }${previewingBook.subject ? ` · ${previewingBook.subject}` : ""}`
            : undefined
        }
        maxWidthClass="w-[min(92vw,420px)]"
      >
        {previewingBook?.imageUrl ? (
          <div className="flex justify-center">
            <Image
              src={previewingBook.imageUrl}
              alt={previewingBook.title}
              width={320}
              height={420}
              unoptimized
              className="max-h-[65vh] w-auto rounded-lg border border-slate-200 object-contain"
            />
          </div>
        ) : null}
      </ModalDialog>

      {/* Student Shareable Registration Link Modal */}
      <ModalDialog
        open={studentInviteModalOpen}
        onClose={() => setStudentInviteModalOpen(false)}
        title="Student Registration Link"
        description="Share this link with students so they can select a book (with cover photo & author) and submit their delivery address."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="st-invite-book">Default Book (Optional)</Label>
              <Select
                id="st-invite-book"
                value={inviteDefaultBookId}
                onChange={(e) => setInviteDefaultBookId(e.target.value)}
              >
                <option value="">Student chooses any active book</option>
                {books
                  .filter((b) => b.isActive)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} ({b.labelCode})
                    </option>
                  ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="st-invite-expiry">Link Validity (Days)</Label>
              <Input
                id="st-invite-expiry"
                type="number"
                min={1}
                max={365}
                value={inviteExpiryDays}
                onChange={(e) => setInviteExpiryDays(e.target.value)}
              />
            </div>
          </div>

          <Button
            type="button"
            disabled={generatingInvite}
            onClick={() => void handleGenerateStudentLink()}
            className="w-full"
          >
            <Link2 className="h-4 w-4" aria-hidden="true" />
            {generatingInvite ? "Generating Link..." : "Create Registration Link"}
          </Button>

          {generatedRegisterUrl ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2.5">
              <Label htmlFor="st-generated-url" className="text-emerald-900">
                Shareable Student Link
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="st-generated-url"
                  readOnly
                  value={generatedRegisterUrl}
                  className="font-mono text-xs bg-white"
                  onFocus={(e) => e.currentTarget.select()}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleCopyStudentLink()}
                >
                  {copiedRegisterLink ? (
                    <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copiedRegisterLink ? "Copied" : "Copy"}
                </Button>
                <a
                  href={generatedRegisterUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Open student registration link in new tab"
                    title="Open Form"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </a>
              </div>
            </div>
          ) : null}
        </div>
      </ModalDialog>
    </div>
  );
}
