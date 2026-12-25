import { describe, expect, it } from "vitest";
import {
  getAllowedNextStatuses,
  validateStatusTransition,
} from "@/lib/domain/workflow";

describe("complaint lifecycle status transitions", () => {
  it("allows valid manager triage, assignment, verification, rejection, and reopen transitions", () => {
    expect(
      validateStatusTransition({
        from: "submitted",
        to: "under_review",
        actorRole: "manager",
        actorId: "mgr-1",
      }).allowed
    ).toBe(true);

    expect(
      validateStatusTransition({
        from: "under_review",
        to: "assigned",
        actorRole: "manager",
        actorId: "mgr-1",
      }).allowed
    ).toBe(true);

    expect(
      validateStatusTransition({
        from: "resolved",
        to: "verified_closed",
        actorRole: "manager",
        actorId: "mgr-1",
        assignedTechnicianId: "tech-1",
      }).allowed
    ).toBe(true);

    expect(
      validateStatusTransition({
        from: "verified_closed",
        to: "reopened",
        actorRole: "manager",
        actorId: "mgr-1",
      }).allowed
    ).toBe(true);

    expect(
      validateStatusTransition({
        from: "submitted",
        to: "rejected",
        actorRole: "manager",
        actorId: "mgr-1",
      }).allowed
    ).toBe(true);
  });

  it("allows assigned technician to progress work and resolve, but never self-verify or assign", () => {
    expect(
      validateStatusTransition({
        from: "assigned",
        to: "in_progress",
        actorRole: "technician",
        actorId: "tech-1",
        assignedTechnicianId: "tech-1",
      }).allowed
    ).toBe(true);

    expect(
      validateStatusTransition({
        from: "in_progress",
        to: "resolved",
        actorRole: "technician",
        actorId: "tech-1",
        assignedTechnicianId: "tech-1",
      }).allowed
    ).toBe(true);

    // Unrelated technician blocked
    expect(
      validateStatusTransition({
        from: "assigned",
        to: "in_progress",
        actorRole: "technician",
        actorId: "tech-2",
        assignedTechnicianId: "tech-1",
      }).allowed
    ).toBe(false);

    // Technician cannot close/verify own repair
    expect(
      validateStatusTransition({
        from: "resolved",
        to: "verified_closed",
        actorRole: "technician",
        actorId: "tech-1",
        assignedTechnicianId: "tech-1",
      }).allowed
    ).toBe(false);

    // Manager cannot self-verify if somehow assigned
    expect(
      validateStatusTransition({
        from: "resolved",
        to: "verified_closed",
        actorRole: "manager",
        actorId: "user-x",
        assignedTechnicianId: "user-x",
      }).allowed
    ).toBe(false);
  });

  it("rejects invalid skipping transitions", () => {
    expect(
      validateStatusTransition({
        from: "submitted",
        to: "verified_closed",
        actorRole: "manager",
        actorId: "mgr-1",
      }).allowed
    ).toBe(false);

    expect(
      validateStatusTransition({
        from: "assigned",
        to: "resolved",
        actorRole: "technician",
        actorId: "tech-1",
        assignedTechnicianId: "tech-1",
      }).allowed
    ).toBe(false);

    expect(
      validateStatusTransition({
        from: "resolved",
        to: "resolved",
        actorRole: "technician",
        actorId: "tech-1",
        assignedTechnicianId: "tech-1",
      }).allowed
    ).toBe(false);

    expect(getAllowedNextStatuses("resolved", "manager")).toEqual([
      "verified_closed",
      "reopened",
    ]);
    expect(getAllowedNextStatuses("resolved", "technician")).toEqual([]);
  });
});
