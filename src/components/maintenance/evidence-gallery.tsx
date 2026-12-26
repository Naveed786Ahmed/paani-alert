import { AlertTriangle, Image as ImageIcon } from "lucide-react";
import type { ComplaintEvidenceRecord } from "@/lib/domain/types";
import { formatDateTime, formatFileSize } from "@/lib/domain/format";

export function EvidenceGallery({
  evidence,
  highlightMissingRepair = false,
}: {
  evidence: ComplaintEvidenceRecord[];
  highlightMissingRepair?: boolean;
}) {
  const repairCount = evidence.filter(
    (item) => item.evidence_type === "repair_evidence"
  ).length;

  return (
    <div className="space-y-3">
      {highlightMissingRepair && repairCount === 0 ? (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-[6px] border border-[#e7d4a8] bg-[#faf3e3] px-3.5 py-2.5 text-xs text-[#6f4700]"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]"
            aria-hidden="true"
          />
          <span>
            No repair evidence photo has been uploaded by the technician yet.
            Verify carefully before approving closure.
          </span>
        </div>
      ) : null}

      {evidence.length === 0 ? (
        <div className="flex items-center gap-2.5 rounded-[6px] border border-dashed border-border px-4 py-5 text-xs text-muted-foreground">
          <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>No photos uploaded yet.</span>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {evidence.map((item) => (
            <figure
              key={item.id}
              className="overflow-hidden rounded-[8px] border border-border bg-background"
            >
              {item.signed_url ? (
                <a
                  href={item.signed_url}
                  target="_blank"
                  rel="noreferrer"
                  className="block overflow-hidden"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.signed_url}
                    alt={
                      item.evidence_type === "fault_photo"
                        ? "Citizen fault photo"
                        : "Technician repair evidence"
                    }
                    className="h-32 w-full object-cover transition-transform duration-200 hover:scale-105"
                  />
                </a>
              ) : (
                <div className="flex h-32 items-center justify-center bg-secondary text-xs text-muted-foreground">
                  Preview unavailable
                </div>
              )}
              <figcaption className="space-y-0.5 px-2.5 py-2">
                <p className="font-mono text-[9px] font-medium uppercase tracking-[0.06em] text-teal">
                  {item.evidence_type === "fault_photo"
                    ? "Citizen Photo"
                    : "Repair Evidence"}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {formatFileSize(item.file_size_bytes)} ·{" "}
                  {formatDateTime(item.created_at)}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
