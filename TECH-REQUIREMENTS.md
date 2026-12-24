# Paani Alert
# Technical Requirements

## 1. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | Next.js (App Router) | Web application |
| Language | TypeScript | Type safety |
| Styling | Tailwind CSS | Responsive styling |
| UI Components | shadcn/ui | Consistent interface |
| Backend | Next.js Server Actions / Route Handlers | Application logic and APIs |
| Database | Supabase PostgreSQL | Relational data |
| Authentication | Supabase Auth | Manager and technician authentication |
| Authorization | Role checks + PostgreSQL RLS | Access control |
| File Storage | Supabase Storage | Complaint and repair photos |
| Maps | Leaflet + OpenStreetMap | Water-point map |
| QR | qrcode | Water-point QR generation |
| Charts | Recharts | Management analytics |
| Validation | Zod | Input validation |
| Unit Testing | Vitest | Business logic tests |
| E2E Testing | Playwright | Critical user journeys |
| Deployment | Vercel | Application hosting |
| Version Control | Git + GitHub | Source management |

## 2. Architecture

Use a modular monolithic architecture.

The application will have:
- Presentation layer: UI and user interactions.
- Application layer: workflows and business rules.
- Data layer: Supabase database and storage.
- Authentication and authorization layer: identity and permissions.

Avoid microservices and unnecessary distributed architecture.

## 3. Core Data Entities

Initial database entities:

- profiles
- water_points
- complaints
- complaint_assignments
- complaint_updates
- activity_logs

Relationships and exact columns will be defined during feature-level technical planning.

Every complaint must reference a valid water point.

Every assignment must reference a valid technician and complaint.

Activity records must identify the responsible actor and timestamp.

## 4. Authentication and Authorization

- Managers and technicians must authenticate.
- Citizen reporting should not require account registration.
- Citizens receive a secure complaint tracking token.
- Technicians can access only their assigned complaints.
- Managers can review and manage operational records.
- Database Row Level Security must protect sensitive records.
- Never expose Supabase service-role credentials to the browser.

## 5. Complaint and Maintenance Rules

- Complaint references must be unique.
- Complaint status transitions must be validated.
- Technicians can submit work as resolved but cannot independently verify closure.
- Manager verification is required before closure.
- Rejected verification must include a reason.
- Reopened complaints must retain their previous activity history.
- Duplicate reports must be flagged for manager review.
- Important status changes and assignments must be auditable.

## 6. QR and Map Requirements

- Every registered water point receives a unique identifier.
- QR codes must point to that water point's public reporting route.
- QR codes must not expose private database information.
- Water-point coordinates are optional until verified.
- Maps must use a suitable open map provider.
- The application must remain usable if map tiles fail to load.

## 7. Photo Upload Requirements

- Citizens can optionally upload fault photos.
- Technicians can upload repair evidence.
- Validate file type and size.
- Store files in controlled storage.
- Do not expose private evidence through unrestricted public URLs.

## 8. Security Requirements

- Validate all user input on the server.
- Enforce role-based permissions on the server and database.
- Protect against unauthorized record access.
- Never trust client-submitted user IDs or roles.
- Use environment variables for credentials.
- Never commit .env files or API secrets.
- Apply file upload validation.
- Avoid exposing citizen tracking tokens in logs.
- Record critical operational actions.

## 9. Interface Requirements

- Mobile-first citizen reporting.
- Responsive manager dashboard.
- Technician-focused assigned-job interface.
- Clear complaint status indicators.
- Accessible forms and validation messages.
- Loading, empty, success, and error states.
- Consistent design system across user roles.

## 10. Testing Requirements

Test critical business rules:
- Complaint creation.
- Water-point association.
- Role-based access.
- Technician assignment.
- Status transitions.
- Repair verification.
- Reopening.
- Activity history.
- Secure complaint tracking.

Critical end-to-end journey must be tested before deployment.

## 11. Deployment and Configuration

Required configuration:
- Supabase project.
- Database schema and migrations.
- Supabase Auth configuration.
- Storage bucket and access policies.
- Vercel deployment.
- Environment variables.
- GitHub repository.

Provide .env.example without real secrets.

## 12. Development Constraints

- Eight-hour hackathon development window.
- Prioritize complete end-to-end functionality.
- Avoid paid dependencies and unnecessary services.
- Keep code modular and maintainable.
- Do not introduce technologies without a clear requirement.
- AI photo analysis is optional and must not block the core workflow.

## 13. Engineering Standards

- TypeScript strict mode.
- Reusable components.
- Clear separation of business logic and presentation.
- Server-side validation.
- Meaningful error handling.
- Feature-specific tests.
- No hardcoded secrets.
- No fake success responses.
- No unverified operational assumptions.