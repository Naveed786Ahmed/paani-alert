# Paani Alert
## Client Brief

**Project Type:** Water Point Maintenance Management System  
**Initial Target Organization:** Saylani Welfare International Trust  
**Initial Geographic Focus:** Karachi, Pakistan  
**Development Constraint:** 8-hour hackathon

---

## 1. Product Vision

Paani Alert is a centralized digital maintenance management platform designed to improve the reporting, assignment, tracking, and verification of faults at public drinking-water points.

The initial focus is on Saylani-associated water points. The system should establish a transparent and accountable maintenance workflow that can later be adapted for other organizations and public water services.

## 2. Problem Statement

When a public water point develops a fault, reporting alone does not guarantee that the issue reaches the responsible person, gets repaired on time, or is properly verified.

Paani Alert aims to address this operational gap through a structured digital workflow, from fault reporting to verified repair closure.

## 3. Product Objectives

1. Make water-point fault reporting accessible.
2. Identify each registered water point uniquely.
3. Centralize complaint review and technician assignment.
4. Track repair progress and supporting evidence.
5. Ensure completed repairs are verified before closure.
6. Maintain an auditable history of maintenance activities.
7. Provide management with actionable maintenance insights.

## 4. Primary User Roles

### Citizen
- Identify a water point using its QR code.
- Report a fault with a category, description, and optional photo.
- Receive a complaint reference.
- Track their own complaint.

### Manager
- Register and manage water points.
- Review incoming complaints.
- Identify possible duplicate reports.
- Set priority and assign technicians.
- Monitor repair progress.
- Verify, reject, or reopen completed repairs.
- View maintenance analytics.

### Technician
- Access assigned maintenance jobs.
- Inspect reported problems.
- Update repair progress.
- Record findings and work performed.
- Upload repair evidence.
- Mark work as resolved for manager verification.

## 5. Proposed Core Features

### F01: Water Point Management
- Register water points with unique identifiers.
- Store location and relevant asset details.
- Generate QR codes for individual water points.
- Maintain operational status.

### F02: Citizen Fault Reporting
- Open a water point's reporting page through QR.
- Select a fault category.
- Submit a description and optional photo.
- Generate a unique complaint reference.
- Provide secure complaint tracking.

### F03: Maintenance Operations
- Manager complaint review.
- Priority assignment.
- Technician assignment.
- Technician job dashboard.
- Repair progress updates and evidence.

### F04: Verification and Accountability
- Manager approval or rejection of completed work.
- Reopen unsuccessful or recurring repairs.
- Maintain activity history with timestamps and responsible users.

### F05: Management Dashboard
- Total registered water points.
- Operational and faulty water points.
- Pending and overdue complaints.
- Common fault categories.
- Average repair duration.
- Technician workload.

### F06: AI-Assisted Fault Analysis (Optional)
- Analyze submitted fault photos for possible visible issues.
- Provide suggestions to assist inspection.
- Never treat AI output as a confirmed technical diagnosis.
- Final diagnosis and repair decisions remain with technicians.

## 6. Proposed Fault Categories

- Water supply unavailable or low output.
- Leakage or damaged tap.
- Pump or electrical issue.
- Filtration system issue.
- Water quality concern.
- Cleanliness or sanitation.
- Other / unknown issue.

These are initial reporting categories, not confirmed Saylani maintenance records.

## 7. Complaint Lifecycle

`Submitted → Under Review → Assigned → In Progress → Resolved → Verified / Closed`

Exception states:
- Rejected: Invalid or unsupported complaint, with a recorded reason.
- Reopened: Repair failed verification or the problem recurred.

A technician marking a job resolved must not automatically close the complaint.

## 8. Product Rules and Quality Expectations

1. Every complaint must be associated with a registered water point.
2. Each complaint must have a unique reference.
3. Citizens must not access other citizens' private complaint information.
4. Technicians must only access jobs assigned to them.
5. Only authorized managers can assign technicians and verify repairs.
6. Repair closure requires verification.
7. Important actions must record the actor and timestamp.
8. Duplicate reports must be flagged for review, not automatically merged.
9. AI suggestions must never replace human technical judgment.
10. The interface must be responsive and usable on mobile devices.
11. User-facing errors must be understandable.
12. The system must protect uploaded photos and operational data.

## 9. Development Priorities

**MVP:** A complete working workflow from water-point registration and citizen reporting through technician repair and manager verification.

**Secondary:** Map visualization, maintenance analytics, and improved reporting experience.

**Optional:** Gemini-powered photo analysis and other AI-assisted capabilities.

## 10. Project Constraints

- Development must fit within an 8-hour hackathon.
- Core functionality takes priority over decorative features.
- Avoid unnecessary paid services.
- Keep the architecture maintainable and extensible.
- Every feature must have its own specification, technical plan, and task list.
- Tests must validate important business rules before implementation is considered complete.

## 11. Assumptions and Open Questions

- Actual Saylani water-point locations and asset details require verification.
- Actual equipment types and maintenance procedures require verification.
- The organization's existing complaint and technician assignment process is unknown.
- Operational deployment permissions and access to real organizational data are not yet confirmed.

Do not present these assumptions as established facts.

## 12. Definition of Success

A successful MVP must demonstrate this complete scenario:

A citizen reports a fault at a registered water point, a manager reviews and assigns the complaint, a technician records repair progress and evidence, and the manager verifies the repair before closing it. The complete activity history remains available for accountability.