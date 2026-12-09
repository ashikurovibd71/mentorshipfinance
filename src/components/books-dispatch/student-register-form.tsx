"use client";

import * as React from "react";
import Image from "next/image";
import { BookOpen, CheckCircle2, Lock, UserCheck } from "lucide-react";
import { toast } from "sonner";
import type { PublicBookOption } from "@/services/book-dispatch.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/form-controls";

export function StudentRegisterForm({
  token,
  books,
  defaultBookId = null,
  companyName = "Mentorship Finance",
  tagline = "EdTech Accounting & Financial Management",
}: {
  token: string;
  books: PublicBookOption[];
  defaultBookId?: string | null;
  companyName?: string;
  tagline?: string;
}) {
  const initialSelected = React.useMemo(() => {
    if (defaultBookId && books.some((b) => b.id === defaultBookId)) {
      return defaultBookId;
    }
    return books[0]?.id ?? "";
  }, [books, defaultBookId]);

  const [selectedBookId, setSelectedBookId] = React.useState(initialSelected);
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [altPhone, setAltPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [district, setDistrict] = React.useState("");
  const [thana, setThana] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const errorBannerRef = React.useRef<HTMLDivElement>(null);

  const [submitted, setSubmitted] = React.useState<{
    studentName: string;
    phone: string;
    bookLabel: string;
    bookTitle: string;
    bookAuthor: string | null;
    imageUrl: string | null;
  } | null>(null);

  const selectedBook = React.useMemo(
    () => books.find((b) => b.id === selectedBookId) ?? null,
    [books, selectedBookId]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBook) {
      setErrorMsg("Please select a book first.");
      errorBannerRef.current?.focus();
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/student-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          bookId: selectedBook.id,
          name,
          phone,
          altPhone: altPhone || null,
          email: email || null,
          district: district || null,
          thana: thana || null,
          address,
          notes: notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = json.error || "Failed to submit registration";
        setErrorMsg(msg);
        toast.error(msg);
        setTimeout(() => errorBannerRef.current?.focus(), 20);
        return;
      }

      setSubmitted({
        studentName: json.student.name,
        phone: json.student.phone,
        bookLabel: json.book.labelCode,
        bookTitle: json.book.title,
        bookAuthor: json.book.author ?? null,
        imageUrl: selectedBook.imageUrl,
      });
      toast.success("Registration submitted!");
    } catch {
      const msg = "Network error while submitting. Please try again.";
      setErrorMsg(msg);
      toast.error(msg);
      setTimeout(() => errorBannerRef.current?.focus(), 20);
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <Card className="border-emerald-200 shadow-sm">
        <CardContent className="p-8 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-slate-900">
              Registration Confirmed!
            </h1>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Thank you, <strong>{submitted.studentName}</strong>. Your order is now queued for courier dispatch from{" "}
              <strong>{companyName}</strong>.
            </p>
          </div>

          <div className="mx-auto max-w-sm rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center gap-4 text-left">
            {submitted.imageUrl ? (
              <Image
                src={submitted.imageUrl}
                alt={submitted.bookTitle}
                width={56}
                height={74}
                unoptimized
                className="h-18.5 w-14 shrink-0 rounded-lg border border-slate-200 bg-white object-cover"
              />
            ) : (
              <div className="flex h-18.5 w-14 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-slate-400">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-slate-900 truncate">
                {submitted.bookTitle}
              </p>
              {submitted.bookAuthor ? (
                <p className="text-xs text-slate-600">
                  by {submitted.bookAuthor}
                </p>
              ) : null}
              <p className="mt-1 inline-block rounded bg-brand-100 px-2 py-0.5 font-mono text-xs font-bold text-brand-800">
                {submitted.bookLabel}
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Updates will be sent to {submitted.phone}
            {email ? ` and ${email}` : ""} once your parcel is dispatched.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-sm border-slate-200">
      <CardHeader className="border-b border-slate-100 pb-5">
        <div className="flex items-center gap-3.5">
          <Image
            src="/logo.png"
            alt={companyName}
            width={44}
            height={44}
            unoptimized
            className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 bg-white p-1 object-contain"
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
              {companyName}
            </p>
            <h1 className="text-xl font-bold text-slate-900">
              Student Book Registration
            </h1>
            <p className="text-xs text-slate-500">{tagline}</p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-6">
        {books.length === 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-900">
            No active books are currently open for registration. Please contact{" "}
            <strong>{companyName}</strong>.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6" noValidate={false}>
            {errorMsg ? (
              <div
                ref={errorBannerRef}
                tabIndex={-1}
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                {errorMsg}
              </div>
            ) : null}

            {/* Step 1: Select Book (shows Image + Title + Author) */}
            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-slate-900">
                1. Choose Your Book <span className="text-rose-600" aria-hidden="true">*</span>
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {books.map((book) => {
                  const isSelected = book.id === selectedBookId;
                  return (
                    <label
                      key={book.id}
                      className={`group relative flex items-start gap-3.5 rounded-xl border p-3.5 cursor-pointer transition-all ${
                        isSelected
                          ? "border-brand-700 bg-brand-50/40 ring-2 ring-brand-700/20"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                      }`}
                    >
                      <input
                        type="radio"
                        name="bookId"
                        value={book.id}
                        checked={isSelected}
                        onChange={() => setSelectedBookId(book.id)}
                        className="mt-1 h-4 w-4 shrink-0 accent-brand-700"
                      />
                      {book.imageUrl ? (
                        <Image
                          src={book.imageUrl}
                          alt={book.title}
                          width={52}
                          height={68}
                          unoptimized
                          className="h-17 w-13 shrink-0 rounded-lg border border-slate-200 bg-white object-cover shadow-2xs"
                        />
                      ) : (
                        <div className="flex h-17 w-13 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-400">
                          <BookOpen className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-semibold text-slate-900 leading-snug">
                          {book.title}
                        </p>
                        {book.author ? (
                          <p className="text-xs font-medium text-slate-700">
                            Author: {book.author}
                          </p>
                        ) : null}
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                            {book.labelCode}
                          </span>
                          {book.subject ? (
                            <span className="text-[11px] text-slate-500">
                              {book.subject}
                            </span>
                          ) : null}
                          {Number(book.unitPrice || 0) > 0 ? (
                            <span className="text-[11px] font-semibold text-brand-800">
                              ৳{Number(book.unitPrice).toFixed(0)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Auto-Filled Read-Only Barcode Field */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="reg-book-barcode" className="mb-0">
                  Selected Book Barcode / Code
                </Label>
                <Badge variant="neutral" className="gap-1">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Auto-filled · View Only
                </Badge>
              </div>
              <Input
                id="reg-book-barcode"
                name="bookLabel"
                type="text"
                readOnly
                aria-readonly="true"
                aria-describedby="reg-book-barcode-hint"
                value={selectedBook?.labelCode || ""}
                className="font-mono font-bold bg-slate-100 text-slate-800 border-slate-300 cursor-not-allowed focus-visible:ring-0"
              />
              {selectedBook ? (
                <p id="reg-book-barcode-hint" className="text-xs text-slate-600">
                  {selectedBook.title}
                  {selectedBook.author ? ` · Author: ${selectedBook.author}` : ""}
                </p>
              ) : null}
            </div>

            {/* Step 2: Student Delivery Details */}
            <div className="space-y-4">
              <CardTitle className="text-sm font-semibold text-slate-900">
                2. Student &amp; Delivery Information
              </CardTitle>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="sr-name" required>
                    Full Name
                  </Label>
                  <Input
                    id="sr-name"
                    name="name"
                    required
                    autoComplete="name"
                    placeholder="e.g. Arafat Hossain"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    enterKeyHint="next"
                  />
                </div>
                <div>
                  <Label htmlFor="sr-phone" required>
                    Mobile Number
                  </Label>
                  <Input
                    id="sr-phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    required
                    autoComplete="tel"
                    placeholder="017XXXXXXXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    enterKeyHint="next"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="sr-alt-phone">Alternative Phone</Label>
                  <Input
                    id="sr-alt-phone"
                    name="altPhone"
                    type="tel"
                    inputMode="tel"
                    placeholder="018XXXXXXXX"
                    value={altPhone}
                    onChange={(e) => setAltPhone(e.target.value)}
                    enterKeyHint="next"
                  />
                </div>
                <div>
                  <Label htmlFor="sr-email">Email (For Tracking Link)</Label>
                  <Input
                    id="sr-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="student@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    enterKeyHint="next"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="sr-district">District</Label>
                  <Input
                    id="sr-district"
                    name="district"
                    autoComplete="address-level2"
                    placeholder="e.g. Dhaka"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    enterKeyHint="next"
                  />
                </div>
                <div>
                  <Label htmlFor="sr-thana">Thana / Upazila</Label>
                  <Input
                    id="sr-thana"
                    name="thana"
                    placeholder="e.g. Mirpur"
                    value={thana}
                    onChange={(e) => setThana(e.target.value)}
                    enterKeyHint="next"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="sr-address" required>
                  Full Delivery Address
                </Label>
                <Textarea
                  id="sr-address"
                  name="address"
                  rows={2}
                  required
                  autoComplete="street-address"
                  placeholder="House, Road, Block / Village, Post Office..."
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="sr-notes">Notes (Optional)</Label>
                <Input
                  id="sr-notes"
                  name="notes"
                  placeholder="Any delivery instruction..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  enterKeyHint="done"
                />
              </div>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                disabled={submitting || !selectedBook}
                className="w-full h-11 text-sm font-semibold"
              >
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                {submitting ? "Submitting Registration..." : "Submit Book Registration"}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
