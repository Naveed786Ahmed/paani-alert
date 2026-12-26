"use client";

import { useActionState, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  Unlock,
} from "lucide-react";
import type { WaterPointActionState } from "@/lib/actions/water-points";
import { generateWaterPointCode } from "@/lib/domain/water-point-code";
import {
  WATER_POINT_STATUSES,
  WATER_POINT_STATUS_LABELS,
  type WaterPointStatus,
} from "@/lib/domain/constants";
import type { WaterPointRecord } from "@/lib/domain/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { WaterPointLocationPicker } from "./water-point-location-picker";

interface WaterPointFormProps {
  action: (
    prevState: WaterPointActionState,
    formData: FormData
  ) => Promise<WaterPointActionState>;
  initial?: WaterPointRecord | null;
  submitLabel: string;
}

const INITIAL_STATE: WaterPointActionState = { error: null };

export function WaterPointForm({
  action,
  initial,
  submitLabel,
}: WaterPointFormProps) {
  const isEditing = Boolean(initial);
  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);
  const fe = state.fieldErrors ?? {};

  // Controlled state ensures form inputs are preserved after a validation error.
  const [code, setCode] = useState(initial?.code ?? "");
  const [codeUnlocked, setCodeUnlocked] = useState(!isEditing);
  const [status, setStatus] = useState<WaterPointStatus>(
    initial?.status ?? "operational"
  );
  const [name, setName] = useState(initial?.name ?? "");
  const [area, setArea] = useState(initial?.area ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [latitude, setLatitude] = useState(
    initial?.latitude !== null && initial?.latitude !== undefined
      ? String(initial.latitude)
      : ""
  );
  const [longitude, setLongitude] = useState(
    initial?.longitude !== null && initial?.longitude !== undefined
      ? String(initial.longitude)
      : ""
  );
  const [description, setDescription] = useState(initial?.description ?? "");

  function handleGenerateCode() {
    setCode(generateWaterPointCode("WP"));
  }

  return (
    <form action={formAction} noValidate className="space-y-5">
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}

      {state.error ? (
        <Alert
          variant="destructive"
          className="flex items-start gap-2.5 rounded-[4px] border-[#e4bcbc] bg-[#faf2f2] px-3.5 py-3 text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <AlertDescription className="text-[13px] leading-snug">
            {state.error}
          </AlertDescription>
        </Alert>
      ) : null}

      {state.success ? (
        <Alert className="flex items-start gap-2.5 rounded-[4px] border-[#b8d9d8] bg-teal-soft px-3.5 py-3 text-[#0b5d5c]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <AlertDescription className="text-[13px] leading-snug">
            {state.success}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="code" className="text-[13px] font-medium">
              Water Point ID
            </Label>
            {isEditing ? (
              <button
                type="button"
                onClick={() => setCodeUnlocked((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal hover:text-[#0b5d5c] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {codeUnlocked ? (
                  <>
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Lock ID
                  </>
                ) : (
                  <>
                    <Unlock className="h-3 w-3" aria-hidden="true" />
                    Rename ID
                  </>
                )}
              </button>
            ) : null}
          </div>

          <div className="flex gap-2">
            <Input
              id="code"
              name="code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              readOnly={isEditing && !codeUnlocked}
              placeholder="Leave blank to auto-generate"
              aria-invalid={Boolean(fe.code)}
              aria-describedby="code-help"
              className={`font-mono uppercase ${
                isEditing && !codeUnlocked
                  ? "bg-secondary/60 text-foreground/80"
                  : ""
              } ${fe.code ? "border-destructive" : ""}`}
              disabled={isPending}
            />
            {!isEditing ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleGenerateCode}
                disabled={isPending}
                className="h-11 shrink-0 px-3 text-xs"
                title="Generate a unique water point ID"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Generate</span>
              </Button>
            ) : null}
          </div>

          {fe.code ? (
            <p id="code-help" role="alert" className="text-xs font-medium text-destructive">
              {fe.code}
            </p>
          ) : isEditing && codeUnlocked ? (
            <p id="code-help" className="text-[11px] font-medium text-[#8a5800]">
              Renaming this ID will change its QR URL and invalidate printed labels.
            </p>
          ) : (
            <p id="code-help" className="text-[11px] text-muted-foreground">
              {isEditing
                ? "Locked to keep existing printed QR stickers valid."
                : "3–25 characters (A–Z, 0–9, hyphens), or auto-generated."}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="status" className="text-[13px] font-medium">
            Operational Status
          </Label>
          <Select
            id="status"
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as WaterPointStatus)}
            disabled={isPending}
            className="h-11"
          >
            {WATER_POINT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {WATER_POINT_STATUS_LABELS[st]}
              </option>
            ))}
          </Select>
          {fe.status ? (
            <p role="alert" className="text-xs font-medium text-destructive">
              {fe.status}
            </p>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="name" className="text-[13px] font-medium">
            Name / Label <span className="text-destructive">*</span>
          </Label>
          <Input
            id="name"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Descriptive site name"
            required
            aria-invalid={Boolean(fe.name)}
            disabled={isPending}
            className={fe.name ? "border-destructive" : undefined}
          />
          {fe.name ? (
            <p role="alert" className="text-xs font-medium text-destructive">
              {fe.name}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="area" className="text-[13px] font-medium">
            Area / Neighborhood <span className="text-destructive">*</span>
          </Label>
          <Input
            id="area"
            name="area"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            placeholder="Neighborhood or town"
            required
            aria-invalid={Boolean(fe.area)}
            disabled={isPending}
            className={fe.area ? "border-destructive" : undefined}
          />
          {fe.area ? (
            <p role="alert" className="text-xs font-medium text-destructive">
              {fe.area}
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="address" className="text-[13px] font-medium">
          Address / Location Details <span className="text-destructive">*</span>
        </Label>
        <Input
          id="address"
          name="address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Street, block, or nearby landmark"
          required
          aria-invalid={Boolean(fe.address)}
          disabled={isPending}
          className={fe.address ? "border-destructive" : undefined}
        />
        {fe.address ? (
          <p role="alert" className="text-xs font-medium text-destructive">
            {fe.address}
          </p>
        ) : null}
      </div>

      <fieldset className="space-y-2.5 rounded-[5px] border border-border bg-secondary/30 p-4">
        <legend className="px-1 text-xs font-medium text-muted-foreground">
          Coordinates (optional — enter only verified GPS values)
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="latitude" className="text-[13px] font-medium">
              Latitude
            </Label>
            <Input
              id="latitude"
              name="latitude"
              type="number"
              step="any"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              placeholder="-90 to 90"
              aria-invalid={Boolean(fe.latitude)}
              disabled={isPending}
              className={fe.latitude ? "border-destructive" : undefined}
            />
            {fe.latitude ? (
              <p role="alert" className="text-xs font-medium text-destructive">
                {fe.latitude}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="longitude" className="text-[13px] font-medium">
              Longitude
            </Label>
            <Input
              id="longitude"
              name="longitude"
              type="number"
              step="any"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              placeholder="-180 to 180"
              aria-invalid={Boolean(fe.longitude)}
              disabled={isPending}
              className={fe.longitude ? "border-destructive" : undefined}
            />
            {fe.longitude ? (
              <p role="alert" className="text-xs font-medium text-destructive">
                {fe.longitude}
              </p>
            ) : null}
          </div>
        </div>

        <WaterPointLocationPicker
          latitude={latitude}
          longitude={longitude}
          disabled={isPending}
          onSelect={(lat, lng) => {
            setLatitude(lat);
            setLongitude(lng);
          }}
        />
      </fieldset>

      <div className="space-y-1.5">
        <Label htmlFor="description" className="text-[13px] font-medium">
          Site Notes{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="description"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Access instructions, operating hours, or equipment notes"
          disabled={isPending}
          className={fe.description ? "border-destructive" : undefined}
        />
        {fe.description ? (
          <p role="alert" className="text-xs font-medium text-destructive">
            {fe.description}
          </p>
        ) : null}
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
        <Button type="submit" variant="teal" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Saving…
            </>
          ) : (
            <>
              <Save className="h-4 w-4" aria-hidden="true" />
              {submitLabel}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
