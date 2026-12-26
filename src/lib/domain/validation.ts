import { z } from "zod";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  WATER_POINT_STATUSES,
} from "./constants";

const optionalCoordinate = (min: number, max: number, label: string) =>
  z.preprocess(
    (value) => {
      if (value === "" || value === null || value === undefined) return null;
      const num = typeof value === "string" ? Number(value.trim()) : value;
      return Number.isNaN(num) ? value : num;
    },
    z
      .number({ message: `${label} must be a valid number.` })
      .min(min, `${label} must be at least ${min}.`)
      .max(max, `${label} must be at most ${max}.`)
      .nullable()
  );

export const waterPointFormSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(
        /^[A-Z0-9][A-Z0-9-]{2,24}$/,
        "Code must be 3–25 characters (A–Z, 0–9, hyphens)."
      ),
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters.")
      .max(140, "Name must be under 140 characters."),
    area: z
      .string()
      .trim()
      .min(2, "Area must be at least 2 characters.")
      .max(100, "Area must be under 100 characters."),
    address: z
      .string()
      .trim()
      .min(3, "Address must be at least 3 characters.")
      .max(260, "Address must be under 260 characters."),
    description: z
      .string()
      .trim()
      .max(600, "Description must be under 600 characters.")
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    latitude: optionalCoordinate(-90, 90, "Latitude"),
    longitude: optionalCoordinate(-180, 180, "Longitude"),
    status: z.enum(WATER_POINT_STATUSES),
  })
  .refine(
    (data) =>
      (data.latitude === null && data.longitude === null) ||
      (data.latitude !== null && data.longitude !== null),
    {
      message: "Provide both latitude and longitude, or leave both empty.",
      path: ["latitude"],
    }
  );

export type WaterPointFormInput = z.infer<typeof waterPointFormSchema>;

export const waterPointIdSchema = z.uuid("Invalid water point ID.");

export const waterPointStatusUpdateSchema = z.object({
  id: waterPointIdSchema,
  status: z.enum(WATER_POINT_STATUSES, {
    message: "Select a valid operational status.",
  }),
});

export const publicComplaintSchema = z.object({
  waterPointIdentifier: z.string().trim().min(1, "Missing water point."),
  category: z.enum(COMPLAINT_CATEGORIES, {
    message: "Please select a fault category.",
  }),
  description: z
    .string()
    .trim()
    .min(10, "Please describe the problem in at least 10 characters.")
    .max(1000, "Description must be under 1000 characters."),
});

export const trackComplaintSchema = z.object({
  referenceCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^PA-[0-9]{8}-[A-Z0-9]{6}$/,
      "Enter a valid reference code (e.g., PA-20261225-ABC123)."
    ),
  trackingToken: z
    .string()
    .trim()
    .min(16, "Enter your complete tracking code.")
    .max(128, "Invalid tracking code."),
});

export const assignTechnicianSchema = z.object({
  complaintId: z.uuid("Invalid complaint ID."),
  technicianId: z.uuid("Select a valid technician."),
  note: z
    .string()
    .trim()
    .max(500, "Assignment note must be under 500 characters.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const prioritySchema = z.object({
  complaintId: z.uuid("Invalid complaint ID."),
  priority: z.enum(COMPLAINT_PRIORITIES),
});

export const reasonNoteSchema = z.object({
  complaintId: z.uuid("Invalid complaint ID."),
  reason: z
    .string()
    .trim()
    .min(5, "Provide a reason of at least 5 characters.")
    .max(1000, "Reason must be under 1000 characters."),
});

export const technicianNoteSchema = z.object({
  complaintId: z.uuid("Invalid complaint ID."),
  note: z
    .string()
    .trim()
    .min(3, "Note must be at least 3 characters.")
    .max(1500, "Note must be under 1500 characters."),
});

export const resolutionSchema = z.object({
  complaintId: z.uuid("Invalid complaint ID."),
  note: z
    .string()
    .trim()
    .min(5, "Describe the work performed (at least 5 characters).")
    .max(1500, "Resolution note must be under 1500 characters."),
});

export const inviteTechnicianSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(120, "Full name must be under 120 characters."),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .transform((value) => value.toLowerCase())
    .pipe(z.email("Enter a valid email address.")),
});

export const setPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password must be under 128 characters."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });
