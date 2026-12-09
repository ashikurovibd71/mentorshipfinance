"use client";

import * as React from "react";
import { CheckCircle2, Eye, EyeOff, PlugZap, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import {
  COURIER_PROVIDERS,
  type CourierConfigsMap,
  type CourierProviderId,
} from "@/lib/courier/types";
import type { SettingsData } from "./settings-types";

export function CourierSettingsPanel({
  settings,
  savingCourier,
  testingCourier,
  onSaveCourier,
  onTestCourier,
}: {
  settings: SettingsData;
  savingCourier: boolean;
  testingCourier: boolean;
  onSaveCourier: (payload: {
    activeCourierProvider: CourierProviderId;
    autoDispatchOnScan: boolean;
    courierConfigs: CourierConfigsMap;
  }) => Promise<void>;
  onTestCourier: (provider: CourierProviderId) => Promise<void>;
}) {
  const sanitized = settings.courierConfigs;
  const [activeProvider, setActiveProvider] = React.useState<CourierProviderId>(
    settings.activeCourierProvider || "steadfast"
  );
  const [autoDispatchOnScan, setAutoDispatchOnScan] = React.useState<boolean>(
    settings.autoDispatchOnScan ?? true
  );

  // Per-provider credential inputs (secrets start empty; non-empty updates overwrite saved key)
  const [sfSandbox, setSfSandbox] = React.useState(
    Boolean(sanitized?.steadfast.sandbox)
  );
  const [sfApiKey, setSfApiKey] = React.useState("");
  const [sfSecretKey, setSfSecretKey] = React.useState("");
  const [sfDeliveryType, setSfDeliveryType] = React.useState<0 | 1>(
    sanitized?.steadfast.deliveryType ?? 0
  );

  const [ptSandbox, setPtSandbox] = React.useState(
    Boolean(sanitized?.pathao.sandbox)
  );
  const [ptClientId, setPtClientId] = React.useState("");
  const [ptClientSecret, setPtClientSecret] = React.useState("");
  const [ptUsername, setPtUsername] = React.useState(
    sanitized?.pathao.username || ""
  );
  const [ptPassword, setPtPassword] = React.useState("");
  const [ptStoreId, setPtStoreId] = React.useState(
    sanitized?.pathao.storeId || ""
  );

  const [rxSandbox, setRxSandbox] = React.useState(
    Boolean(sanitized?.redx.sandbox)
  );
  const [rxToken, setRxToken] = React.useState("");
  const [rxStoreId, setRxStoreId] = React.useState(
    sanitized?.redx.pickupStoreId || ""
  );
  const [rxAreaId, setRxAreaId] = React.useState(
    sanitized?.redx.defaultAreaId || ""
  );
  const [rxAreaName, setRxAreaName] = React.useState(
    sanitized?.redx.defaultAreaName || ""
  );

  const [pfSandbox, setPfSandbox] = React.useState(
    Boolean(sanitized?.paperfly.sandbox)
  );
  const [pfUsername, setPfUsername] = React.useState(
    sanitized?.paperfly.username || ""
  );
  const [pfPassword, setPfPassword] = React.useState("");
  const [pfKey, setPfKey] = React.useState("");
  const [pfStoreName, setPfStoreName] = React.useState(
    sanitized?.paperfly.storeName || ""
  );
  const [pfOption, setPfOption] = React.useState<"regular" | "express">(
    sanitized?.paperfly.deliveryOption || "regular"
  );

  const [showSecrets, setShowSecrets] = React.useState(false);
  const [editingProvider, setEditingProvider] =
    React.useState<CourierProviderId>(
      settings.activeCourierProvider || "steadfast"
    );

  function isProviderReady(id: CourierProviderId): boolean {
    if (!sanitized) return false;
    switch (id) {
      case "steadfast":
        return sanitized.steadfast.hasApiKey && sanitized.steadfast.hasSecretKey;
      case "pathao":
        return (
          sanitized.pathao.hasClientId &&
          sanitized.pathao.hasClientSecret &&
          Boolean(sanitized.pathao.username) &&
          sanitized.pathao.hasPassword &&
          Boolean(sanitized.pathao.storeId)
        );
      case "redx":
        return (
          sanitized.redx.hasAccessToken && Boolean(sanitized.redx.pickupStoreId)
        );
      case "paperfly":
        return (
          Boolean(sanitized.paperfly.username) &&
          sanitized.paperfly.hasPassword &&
          sanitized.paperfly.hasPaperflyKey &&
          Boolean(sanitized.paperfly.storeName)
        );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onSaveCourier({
      activeCourierProvider: activeProvider,
      autoDispatchOnScan,
      courierConfigs: {
        steadfast: {
          sandbox: sfSandbox,
          ...(sfApiKey.trim() ? { apiKey: sfApiKey.trim() } : {}),
          ...(sfSecretKey.trim() ? { secretKey: sfSecretKey.trim() } : {}),
          deliveryType: sfDeliveryType,
        },
        pathao: {
          sandbox: ptSandbox,
          ...(ptClientId.trim() ? { clientId: ptClientId.trim() } : {}),
          ...(ptClientSecret.trim()
            ? { clientSecret: ptClientSecret.trim() }
            : {}),
          username: ptUsername.trim(),
          ...(ptPassword.trim() ? { password: ptPassword.trim() } : {}),
          storeId: ptStoreId.trim(),
        },
        redx: {
          sandbox: rxSandbox,
          ...(rxToken.trim() ? { accessToken: rxToken.trim() } : {}),
          pickupStoreId: rxStoreId.trim(),
          defaultAreaId: rxAreaId.trim(),
          defaultAreaName: rxAreaName.trim(),
        },
        paperfly: {
          sandbox: pfSandbox,
          username: pfUsername.trim(),
          ...(pfPassword.trim() ? { password: pfPassword.trim() } : {}),
          ...(pfKey.trim() ? { paperflyKey: pfKey.trim() } : {}),
          storeName: pfStoreName.trim(),
          deliveryOption: pfOption,
        },
      },
    });
    setSfApiKey("");
    setSfSecretKey("");
    setPtClientId("");
    setPtClientSecret("");
    setPtPassword("");
    setRxToken("");
    setPfPassword("");
    setPfKey("");
  }

  const secretType = showSecrets ? "text" : "password";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Truck className="h-4 w-4 text-brand-700" aria-hidden="true" />
              Active Courier
            </CardTitle>
            <Badge variant={isProviderReady(activeProvider) ? "income" : "warning"}>
              {isProviderReady(activeProvider)
                ? `${activeProvider.toUpperCase()} Ready`
                : `${activeProvider.toUpperCase()} Needs Credentials`}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-slate-700 mb-1">
              Default Active Courier Provider
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {COURIER_PROVIDERS.map((p) => {
                const selected = activeProvider === p.id;
                const ready = isProviderReady(p.id);
                return (
                  <label
                    key={p.id}
                    htmlFor={`active-courier-${p.id}`}
                    className={`flex flex-col justify-between gap-2 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                      selected
                        ? "border-brand-600 bg-brand-50/70 ring-1 ring-brand-600"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          id={`active-courier-${p.id}`}
                          type="radio"
                          name="activeCourierProvider"
                          value={p.id}
                          checked={selected}
                          onChange={() => {
                            setActiveProvider(p.id);
                            setEditingProvider(p.id);
                          }}
                          className="h-4 w-4 accent-brand-700"
                        />
                        <span className="text-sm font-semibold text-slate-900">
                          {p.name}
                        </span>
                      </div>
                      {ready ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-emerald-600"
                          aria-label="Configured"
                        />
                      ) : null}
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <input
              id="auto-dispatch-scan"
              name="autoDispatchOnScan"
              type="checkbox"
              checked={autoDispatchOnScan}
              onChange={(e) => setAutoDispatchOnScan(e.target.checked)}
              className="h-4 w-4 accent-brand-700"
            />
            <label htmlFor="auto-dispatch-scan" className="text-sm font-medium text-slate-700">
              Auto-dispatch parcel immediately on POS barcode scan
            </label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">API Credentials</CardTitle>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowSecrets((v) => !v)}
                aria-pressed={showSecrets}
              >
                {showSecrets ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
                {showSecrets ? "Hide Secrets" : "Show Secrets"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={testingCourier}
                onClick={() => void onTestCourier(editingProvider)}
              >
                <PlugZap className="h-4 w-4" aria-hidden="true" />
                {testingCourier
                  ? "Testing..."
                  : `Test ${editingProvider.toUpperCase()}`}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Provider selector buttons for credential editing */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
            {COURIER_PROVIDERS.map((p) => (
              <Button
                key={p.id}
                type="button"
                size="sm"
                variant={editingProvider === p.id ? "default" : "outline"}
                onClick={() => setEditingProvider(p.id)}
              >
                {p.name}
                {isProviderReady(p.id) ? " ✓" : ""}
              </Button>
            ))}
          </div>

          {editingProvider === "steadfast" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="sf-api-key" step={1}>
                  Steadfast Api-Key{" "}
                  {sanitized?.steadfast.hasApiKey ? (
                    <span className="text-xs font-normal text-emerald-700">
                      (Saved)
                    </span>
                  ) : null}
                </Label>
                <Input
                  id="sf-api-key"
                  type={secretType}
                  autoComplete="off"
                  placeholder={
                    sanitized?.steadfast.hasApiKey
                      ? "•••••••• (leave blank to keep current)"
                      : "Enter Steadfast Api-Key"
                  }
                  value={sfApiKey}
                  onChange={(e) => setSfApiKey(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="sf-secret-key" step={2}>
                  Steadfast Secret-Key{" "}
                  {sanitized?.steadfast.hasSecretKey ? (
                    <span className="text-xs font-normal text-emerald-700">
                      (Saved)
                    </span>
                  ) : null}
                </Label>
                <Input
                  id="sf-secret-key"
                  type={secretType}
                  autoComplete="off"
                  placeholder={
                    sanitized?.steadfast.hasSecretKey
                      ? "•••••••• (leave blank to keep current)"
                      : "Enter Steadfast Secret-Key"
                  }
                  value={sfSecretKey}
                  onChange={(e) => setSfSecretKey(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="sf-delivery-type" step={3}>
                  Default Delivery Type
                </Label>
                <Select
                  id="sf-delivery-type"
                  value={String(sfDeliveryType)}
                  onChange={(e) =>
                    setSfDeliveryType(e.target.value === "1" ? 1 : 0)
                  }
                >
                  <option value="0">0 — Home Delivery (Default)</option>
                  <option value="1">1 — Hub Pick Up / Point Delivery</option>
                </Select>
              </div>
              <div className="flex items-center gap-2 pt-6">
                <input
                  id="sf-sandbox"
                  type="checkbox"
                  checked={sfSandbox}
                  onChange={(e) => setSfSandbox(e.target.checked)}
                  className="h-4 w-4 accent-brand-700"
                />
                <label htmlFor="sf-sandbox" className="text-sm text-slate-700">
                  Sandbox / Test flag (Steadfast uses portal.packzy.com)
                </label>
              </div>
            </div>
          ) : null}

          {editingProvider === "pathao" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="pt-client-id" step={1}>
                  Client ID{" "}
                  {sanitized?.pathao.hasClientId ? (
                    <span className="text-xs font-normal text-emerald-700">
                      (Saved)
                    </span>
                  ) : null}
                </Label>
                <Input
                  id="pt-client-id"
                  type={secretType}
                  autoComplete="off"
                  placeholder={
                    sanitized?.pathao.hasClientId
                      ? "•••••••• (leave blank to keep)"
                      : "Pathao Client ID"
                  }
                  value={ptClientId}
                  onChange={(e) => setPtClientId(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="pt-client-secret" step={2}>
                  Client Secret{" "}
                  {sanitized?.pathao.hasClientSecret ? (
                    <span className="text-xs font-normal text-emerald-700">
                      (Saved)
                    </span>
                  ) : null}
                </Label>
                <Input
                  id="pt-client-secret"
                  type={secretType}
                  autoComplete="off"
                  placeholder={
                    sanitized?.pathao.hasClientSecret
                      ? "•••••••• (leave blank to keep)"
                      : "Pathao Client Secret"
                  }
                  value={ptClientSecret}
                  onChange={(e) => setPtClientSecret(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="pt-username" step={3}>
                  Merchant Email / Username
                </Label>
                <Input
                  id="pt-username"
                  type="email"
                  autoComplete="off"
                  placeholder="merchant@example.com"
                  value={ptUsername}
                  onChange={(e) => setPtUsername(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="pt-password" step={4}>
                  Merchant Password{" "}
                  {sanitized?.pathao.hasPassword ? (
                    <span className="text-xs font-normal text-emerald-700">
                      (Saved)
                    </span>
                  ) : null}
                </Label>
                <Input
                  id="pt-password"
                  type={secretType}
                  autoComplete="off"
                  placeholder={
                    sanitized?.pathao.hasPassword
                      ? "•••••••• (leave blank to keep)"
                      : "Merchant Password"
                  }
                  value={ptPassword}
                  onChange={(e) => setPtPassword(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="pt-store-id" step={5}>
                  Pathao Store ID
                </Label>
                <Input
                  id="pt-store-id"
                  inputMode="numeric"
                  placeholder="e.g. 12345"
                  value={ptStoreId}
                  onChange={(e) => setPtStoreId(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2 pt-6">
                <input
                  id="pt-sandbox"
                  type="checkbox"
                  checked={ptSandbox}
                  onChange={(e) => setPtSandbox(e.target.checked)}
                  className="h-4 w-4 accent-brand-700"
                />
                <label htmlFor="pt-sandbox" className="text-sm text-slate-700">
                  Use Pathao Sandbox (`courier-api-sandbox.pathao.com`)
                </label>
              </div>
            </div>
          ) : null}

          {editingProvider === "redx" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="rx-token" step={1}>
                  RedX API Access Token (JWT){" "}
                  {sanitized?.redx.hasAccessToken ? (
                    <span className="text-xs font-normal text-emerald-700">
                      (Saved)
                    </span>
                  ) : null}
                </Label>
                <Input
                  id="rx-token"
                  type={secretType}
                  autoComplete="off"
                  placeholder={
                    sanitized?.redx.hasAccessToken
                      ? "•••••••• (leave blank to keep)"
                      : "Paste JWT token from RedX Merchant Portal"
                  }
                  value={rxToken}
                  onChange={(e) => setRxToken(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="rx-store-id" step={2}>
                  Pickup Store ID
                </Label>
                <Input
                  id="rx-store-id"
                  inputMode="numeric"
                  placeholder="e.g. 12345"
                  value={rxStoreId}
                  onChange={(e) => setRxStoreId(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="rx-area-id" step={3}>
                  Default Delivery Area ID (Fallback)
                </Label>
                <Input
                  id="rx-area-id"
                  inputMode="numeric"
                  placeholder="e.g. 45 (optional if set on student)"
                  value={rxAreaId}
                  onChange={(e) => setRxAreaId(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="rx-area-name" step={4}>
                  Default Delivery Area Name
                </Label>
                <Input
                  id="rx-area-name"
                  placeholder="e.g. Mirpur / Dhaka"
                  value={rxAreaName}
                  onChange={(e) => setRxAreaName(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2 pt-6">
                <input
                  id="rx-sandbox"
                  type="checkbox"
                  checked={rxSandbox}
                  onChange={(e) => setRxSandbox(e.target.checked)}
                  className="h-4 w-4 accent-brand-700"
                />
                <label htmlFor="rx-sandbox" className="text-sm text-slate-700">
                  Use RedX Sandbox (`sandbox.redx.com.bd`)
                </label>
              </div>
            </div>
          ) : null}

          {editingProvider === "paperfly" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="pf-username" step={1}>
                  Merchant Username
                </Label>
                <Input
                  id="pf-username"
                  autoComplete="off"
                  placeholder="Paperfly Merchant Username"
                  value={pfUsername}
                  onChange={(e) => setPfUsername(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="pf-password" step={2}>
                  Merchant Password{" "}
                  {sanitized?.paperfly.hasPassword ? (
                    <span className="text-xs font-normal text-emerald-700">
                      (Saved)
                    </span>
                  ) : null}
                </Label>
                <Input
                  id="pf-password"
                  type={secretType}
                  autoComplete="off"
                  placeholder={
                    sanitized?.paperfly.hasPassword
                      ? "•••••••• (leave blank to keep)"
                      : "Paperfly Password"
                  }
                  value={pfPassword}
                  onChange={(e) => setPfPassword(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="pf-key" step={3}>
                  Paperfly Security Key (`paperflykey`){" "}
                  {sanitized?.paperfly.hasPaperflyKey ? (
                    <span className="text-xs font-normal text-emerald-700">
                      (Saved)
                    </span>
                  ) : null}
                </Label>
                <Input
                  id="pf-key"
                  type={secretType}
                  autoComplete="off"
                  placeholder={
                    sanitized?.paperfly.hasPaperflyKey
                      ? "•••••••• (leave blank to keep)"
                      : "Paperfly Key header value"
                  }
                  value={pfKey}
                  onChange={(e) => setPfKey(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="pf-store" step={4}>
                  Registered Store Name
                </Label>
                <Input
                  id="pf-store"
                  placeholder="Exact Paperfly store name"
                  value={pfStoreName}
                  onChange={(e) => setPfStoreName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="pf-option" step={5}>
                  Delivery Option
                </Label>
                <Select
                  id="pf-option"
                  value={pfOption}
                  onChange={(e) =>
                    setPfOption(
                      e.target.value === "express" ? "express" : "regular"
                    )
                  }
                >
                  <option value="regular">Regular</option>
                  <option value="express">Express</option>
                </Select>
              </div>
              <div className="flex items-center gap-2 pt-6">
                <input
                  id="pf-sandbox"
                  type="checkbox"
                  checked={pfSandbox}
                  onChange={(e) => setPfSandbox(e.target.checked)}
                  className="h-4 w-4 accent-brand-700"
                />
                <label htmlFor="pf-sandbox" className="text-sm text-slate-700">
                  Use Paperfly Sandbox (`api-sandbox.paperflybd.com`)
                </label>
              </div>
            </div>
          ) : null}

          <div className="flex justify-end pt-2 border-t border-slate-200">
            <Button type="submit" disabled={savingCourier}>
              {savingCourier ? "Saving..." : "Save Courier Settings"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
