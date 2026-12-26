import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  WaterPointStatus,
} from "./constants";

export interface WaterPointRecord {
  id: string;
  code: string;
  name: string;
  area: string;
  address: string;
  description: string | null;
  latitude: number | null;
  longitude: number | null;
  status: WaterPointStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ComplaintAssignmentRecord {
  id: string;
  complaint_id: string;
  technician_id: string;
  assigned_by: string;
  note: string | null;
  is_active: boolean;
  assigned_at: string;
  ended_at: string | null;
}

export interface ComplaintSummaryRecord {
  id: string;
  reference_code: string;
  water_point_id: string;
  category: ComplaintCategory;
  description: string;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  assigned_technician_id: string | null;
  is_potential_duplicate: boolean;
  potential_duplicate_of_id: string | null;
  duplicate_reviewed: boolean;
  resolution_notes: string | null;
  rejection_reason: string | null;
  resolved_at: string | null;
  verified_at: string | null;
  verified_by: string | null;
  reopened_at: string | null;
  created_at: string;
  updated_at: string;
  water_point?: {
    id: string;
    code: string;
    name: string;
    area: string;
    address: string;
    status: WaterPointStatus;
  } | null;
  active_assignment?: {
    assigned_at: string;
    note: string | null;
  } | null;
  fault_photo_count?: number;
  repair_evidence_count?: number;
}

export interface ComplaintUpdateRecord {
  id: string;
  complaint_id: string;
  author_id: string;
  author_role: "manager" | "technician";
  update_type: string;
  note: string;
  created_at: string;
}

export interface ComplaintEvidenceRecord {
  id: string;
  complaint_id: string;
  storage_path: string;
  evidence_type: "fault_photo" | "repair_evidence";
  mime_type: string;
  file_size_bytes: number;
  uploaded_by: string | null;
  created_at: string;
  signed_url?: string | null;
}

export interface ActivityLogRecord {
  id: string;
  complaint_id: string;
  event_type: string;
  actor_id: string | null;
  actor_role: "citizen" | "manager" | "technician";
  is_public: boolean;
  summary: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface TechnicianProfileRecord {
  id: string;
  full_name: string;
  role: "technician";
  created_at: string;
}

export interface PublicTrackedComplaint {
  reference_code: string;
  category: ComplaintCategory;
  description: string;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  created_at: string;
  updated_at: string;
  water_point: {
    code: string;
    name: string;
    area: string;
    address: string;
  };
  timeline: Array<{
    event_type: string;
    summary: string;
    created_at: string;
  }>;
}
