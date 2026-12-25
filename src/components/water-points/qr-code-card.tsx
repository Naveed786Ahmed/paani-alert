"use client";

import { useState } from "react";
import { Check, Copy, Download, ExternalLink, Printer } from "lucide-react";
import { BrandMark } from "@/components/brand/brand-mark";
import { Button } from "@/components/ui/button";

interface QrCodeCardProps {
  waterPointId: string;
  code: string;
  name: string;
  area: string;
  qrDataUrl: string;
  reportUrl: string;
}

export function QrCodeCard({
  waterPointId,
  code,
  name,
  area,
  qrDataUrl,
  reportUrl,
}: QrCodeCardProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(reportUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable on non-HTTPS origins.
    }
  }

  return (
    <div className="overflow-hidden rounded-[6px] border border-border-strong/90 bg-card shadow-[0_1px_3px_rgba(14,34,51,0.04)] print:border-2 print:border-primary print:shadow-none">
      <div className="h-[3px] w-full bg-teal" aria-hidden="true" />

      <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-5 py-3">
        <div className="flex items-center gap-2">
          <BrandMark className="hidden h-6 w-6 print:inline-flex" />
          <h2 className="text-sm font-semibold text-foreground">
            <span className="print:hidden">Reporting QR Label</span>
            <span className="hidden print:inline">Paani Alert</span>
          </h2>
        </div>
        <span className="font-mono text-[11px] font-semibold text-primary">
          {code}
        </span>
      </div>

      <div className="flex flex-col items-center p-6 text-center print:p-8">
        <div className="rounded-[6px] border border-border bg-white p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrDataUrl}
            alt={`QR code for reporting faults at ${name} (${code})`}
            className="h-52 w-52"
          />
        </div>

        <p className="mt-4 text-sm font-semibold text-foreground">{name}</p>
        <p className="text-xs text-muted-foreground">{area}</p>

        <p className="mt-2 hidden text-xs font-medium text-primary print:block">
          Scan to report a fault · No account required
        </p>

        <p className="mt-3 w-full break-all rounded-[4px] border border-border bg-background px-2.5 py-2 font-mono text-[10px] text-muted-foreground">
          {reportUrl}
        </p>

        <div className="mt-4 grid w-full grid-cols-2 gap-2 print:hidden">
          <Button asChild variant="teal" size="sm">
            <a href={`/api/water-points/${waterPointId}/qr?format=png`} download>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download PNG
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={`/api/water-points/${waterPointId}/qr?format=svg`} download>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download SVG
            </a>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print Label
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopy}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? "Copied" : "Copy Link"}
          </Button>
        </div>

        <a
          href={reportUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-teal hover:text-[#0b5d5c] hover:underline print:hidden"
        >
          Preview QR destination
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
