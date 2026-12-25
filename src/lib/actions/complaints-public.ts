"use server";

import { revalidatePath } from "next/cache";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { EVIDENCE_BUCKET } from "@/lib/domain/constants";
import {
  buildSubmissionStoragePath,
  validatePhotoUpload,
} from "@/lib/domain/storage";
import {
  generateTrackingToken,
  hashTrackingToken,
} from "@/lib/domain/tracking";
import {
  publicComplaintSchema,
  trackComplaintSchema,
} from "@/lib/domain/validation";
import type { PublicTrackedComplaint } from "@/lib/domain/types";

export interface SubmitComplaintState {
  error: string | null;
  fieldErrors?: Record<string, string>;
  confirmation?: {
    referenceCode: string;
    trackingToken: string;
    isPotentialDuplicate: boolean;
    createdAt: string;
    waterPointCode: string;
    waterPointName: string;
    status: "submitted";
  };
}

export async function submitPublicComplaintAction(
  _prevState: SubmitComplaintState,
  formData: FormData
): Promise<SubmitComplaintState> {
  const parsed = publicComplaintSchema.safeParse({
    waterPointIdentifier: formData.get("waterPointIdentifier"),
    category: formData.get("category"),
    description: formData.get("description"),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      error: "Please fix the highlighted fields and try again.",
      fieldErrors,
    };
  }

  const supabase = createSupabasePublicClient();

  // Verify water point exists BEFORE uploading any photo to prevent orphan storage files.
  let verifiedWaterPoint: { code: string; name: string } | null = null;
  try {
    const { data: wpData, error: wpError } = await supabase.rpc(
      "get_public_water_point",
      { p_identifier: parsed.data.waterPointIdentifier }
    );
    if (wpError) {
      if (wpError.code === "PGRST202" || wpError.code === "PGRST205") {
        return {
          error:
            "Reporting is temporarily unavailable. Please try again later.",
        };
      }
      return { error: "Could not verify this water point. Please try again." };
    }
    const wpRow = Array.isArray(wpData) ? wpData[0] : wpData;
    if (!wpRow?.code) {
      return { error: "This water point could not be found." };
    }
    verifiedWaterPoint = { code: String(wpRow.code), name: String(wpRow.name) };
  } catch {
    return { error: "Unable to verify this water point right now." };
  }

  let photoPath: string | null = null;
  let photoMime: string | null = null;
  let photoSize: number | null = null;

  const rawPhoto = formData.get("photo");
  if (rawPhoto instanceof File && rawPhoto.size > 0) {
    const validation = await validatePhotoUpload(rawPhoto);
    if (!validation.ok) {
      return {
        error: validation.error,
        fieldErrors: { photo: validation.error },
      };
    }

    const storagePath = buildSubmissionStoragePath(validation.file.extension);
    const { error: uploadError } = await supabase.storage
      .from(EVIDENCE_BUCKET)
      .upload(storagePath, validation.file.bytes, {
        contentType: validation.file.mimeType,
        upsert: false,
      });

    if (uploadError) {
      return {
        error:
          "Photo upload failed. No report was submitted — please retry or submit without a photo.",
      };
    }

    photoPath = storagePath;
    photoMime = validation.file.mimeType;
    photoSize = validation.file.sizeBytes;
  }

  // Generate unpredictable tracking credential; persist ONLY its SHA-256 hash.
  const trackingToken = generateTrackingToken();
  const tokenHash = hashTrackingToken(trackingToken);

  try {
    const { data, error } = await supabase.rpc("submit_public_complaint", {
      p_water_point_identifier: verifiedWaterPoint.code,
      p_category: parsed.data.category,
      p_description: parsed.data.description,
      p_tracking_token_hash: tokenHash,
      p_photo_path: photoPath,
      p_photo_mime: photoMime,
      p_photo_size: photoSize,
    });

    if (error) {
      if (error.code === "P0002") {
        return { error: "This water point could not be found." };
      }
      if (error.code === "PGRST202" || error.code === "PGRST205") {
        return {
          error:
            "Reporting is temporarily unavailable. Please try again later.",
        };
      }
      return { error: "Could not submit your complaint. Please try again." };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row?.reference_code) {
      return { error: "Submission did not return a valid reference number." };
    }

    revalidatePath("/manager");
    revalidatePath("/manager/complaints");
    revalidatePath("/manager/analytics");

    // Deliberately omit internal DB complaint_id from citizen response.
    return {
      error: null,
      confirmation: {
        referenceCode: String(row.reference_code),
        trackingToken,
        isPotentialDuplicate: Boolean(row.is_potential_duplicate),
        createdAt: String(row.created_at),
        waterPointCode: verifiedWaterPoint.code,
        waterPointName: verifiedWaterPoint.name,
        status: "submitted",
      },
    };
  } catch {
    return { error: "Unable to submit complaint right now. Please try again." };
  }
}

export interface TrackComplaintState {
  error: string | null;
  fieldErrors?: Record<string, string>;
  complaint?: PublicTrackedComplaint | null;
  notFound?: boolean;
}

export async function trackPublicComplaintAction(
  _prevState: TrackComplaintState,
  formData: FormData
): Promise<TrackComplaintState> {
  const parsed = trackComplaintSchema.safeParse({
    referenceCode: formData.get("referenceCode"),
    trackingToken: formData.get("trackingToken"),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      error: "Please check your reference number and tracking code.",
      fieldErrors,
    };
  }

  try {
    const supabase = createSupabasePublicClient();
    const tokenHash = hashTrackingToken(parsed.data.trackingToken);

    const { data, error } = await supabase.rpc("track_public_complaint", {
      p_reference_code: parsed.data.referenceCode,
      p_tracking_token_hash: tokenHash,
    });

    if (error) {
      return { error: "Tracking service is temporarily unavailable." };
    }

    if (!data) {
      // Generic message prevents enumerating whether unrelated complaints exist.
      return {
        error:
          "No complaint matched that reference number and tracking code.",
        notFound: true,
      };
    }

    return {
      error: null,
      complaint: data as PublicTrackedComplaint,
    };
  } catch {
    return { error: "Unable to check complaint status right now." };
  }
}
