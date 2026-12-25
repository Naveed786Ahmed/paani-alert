export const WATER_POINT_STATUSES = [
  "operational",
  "under_maintenance",
  "non_operational",
  "unknown",
] as const;

export type WaterPointStatus = (typeof WATER_POINT_STATUSES)[number];

export const WATER_POINT_STATUS_LABELS: Record<WaterPointStatus, string> = {
  operational: "Operational",
  under_maintenance: "Under Maintenance",
  non_operational: "Non-Operational",
  unknown: "Unknown",
};

export const COMPLAINT_CATEGORIES = [
  "water_supply",
  "leakage_tap",
  "pump_electrical",
  "filtration",
  "water_quality",
  "sanitation",
  "other",
] as const;

export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export const COMPLAINT_CATEGORY_LABELS: Record<ComplaintCategory, string> = {
  water_supply: "No Water / Low Output",
  leakage_tap: "Leakage / Damaged Tap",
  pump_electrical: "Pump / Electrical Issue",
  filtration: "Filtration System Issue",
  water_quality: "Water Quality Concern",
  sanitation: "Cleanliness / Sanitation",
  other: "Other / Unknown Issue",
};

export const COMPLAINT_STATUSES = [
  "submitted",
  "under_review",
  "assigned",
  "in_progress",
  "resolved",
  "verified_closed",
  "rejected",
  "reopened",
] as const;

export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  submitted: "Submitted",
  under_review: "Under Review",
  assigned: "Assigned",
  in_progress: "In Progress",
  resolved: "Resolved",
  verified_closed: "Verified / Closed",
  rejected: "Rejected",
  reopened: "Reopened",
};

export const COMPLAINT_PRIORITIES = [
  "low",
  "medium",
  "high",
  "critical",
] as const;

export type ComplaintPriority = (typeof COMPLAINT_PRIORITIES)[number];

export const COMPLAINT_PRIORITY_LABELS: Record<ComplaintPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

export const UPDATE_TYPE_LABELS: Record<string, string> = {
  inspection_note: "Inspection Note",
  progress_update: "Progress Update",
  resolution_note: "Resolution Note",
  verification_rejection: "Verification Rejected",
  reopen_reason: "Reopen Reason",
  intake_rejection: "Intake Rejection Reason",
  manager_note: "Manager Note",
};

export const EVIDENCE_BUCKET = "complaint-evidence";
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export type AllowedPhotoMime = (typeof ALLOWED_PHOTO_MIME_TYPES)[number];
