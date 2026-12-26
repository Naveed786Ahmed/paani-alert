# Paani Alert

### Water Point Maintenance Management System

**Making community water point maintenance more visible, trackable, and accountable.**

Paani Alert is a web-based maintenance management platform designed to streamline how faults at community drinking-water points are reported, assigned, repaired, tracked, and verified.

The platform connects citizens, managers, and maintenance technicians through one structured workflow, helping ensure that reported issues do not simply remain complaints but can be followed through to verified resolution.

<p align="center">
  <a href="https://paani-alert-nu.vercel.app/">
    <strong>Live Application</strong>
  </a>
  &nbsp; | &nbsp;
  <a href="https://github.com/Naveed786Ahmed/paani-alert">
    <strong>Source Code</strong>
  </a>
</p>

---

## Table of Contents

- [Overview](#overview)
- [The Problem](#the-problem)
- [The Solution](#the-solution)
- [How It Works](#how-it-works)
- [Core Features](#core-features)
- [User Roles](#user-roles)
- [Complaint Lifecycle](#complaint-lifecycle)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Security and Access Control](#security-and-access-control)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [Testing](#testing)
- [Deployment](#deployment)
- [Project Structure](#project-structure)
- [Project Scope and Limitations](#project-scope-and-limitations)
- [Acknowledgements](#acknowledgements)

---

## Overview

Community water points and reverse osmosis (RO) plants serve as important drinking-water sources in many areas of Karachi.

When a water point develops a technical issue, reporting alone does not guarantee that the responsible team receives the information, maintenance is assigned, or the repair is properly verified.

Paani Alert addresses this operational gap by providing a centralized system for managing the complete maintenance process.

The project was developed as an individual project during **CodeStorm Karachi - Hack Day 2026**, an overnight hackathon organized by Saylani Welfare International Trust at Naya Nazimabad IT Park, Karachi.

The initial evaluation focuses on selected community water-point locations in Karachi. The platform is designed with a workflow that can be adapted for other organizations and public water services.

## The Problem

Traditional complaint reporting can lack a connected process for:

- Identifying the exact water point where an issue occurred.
- Collecting useful information and photographic evidence.
- Assigning maintenance work to the responsible technician.
- Tracking repair progress.
- Confirming whether the reported problem was actually resolved.
- Maintaining a transparent history of maintenance activities.

Without a structured workflow, it becomes difficult to maintain visibility and accountability throughout the maintenance process.

## The Solution

Paani Alert brings the entire process into one digital platform.

Each registered water point has a unique identity and QR code. Citizens can scan the QR code to report a problem without creating an account.

Managers can review incoming complaints, prioritize issues, and assign technicians. Technicians can manage their assigned jobs, document maintenance work, and submit repair evidence.

Once a technician marks a job as resolved, the manager independently reviews the submitted evidence before approving closure.

This creates a connected maintenance workflow from initial reporting to verified resolution.

## How It Works

### 1. Water Point Registration

Managers register water points with relevant information, addresses, and geographical coordinates.

Each registered water point receives a unique identifier and QR code, making it easier to identify the exact location associated with a complaint.

### 2. Citizen Reporting

Citizens scan the water point's QR code to open its public reporting form.

They can:

- Select an issue category.
- Describe the problem.
- Attach a photograph as supporting evidence.
- Submit a complaint without creating an account.

After submission, the citizen receives a complaint reference and a secure tracking link to follow the progress of their report.

### 3. Manager Review and Assignment

Managers receive submitted complaints through their dashboard.

They can review the reported issue, examine available evidence, set its priority, and assign the maintenance request to an appropriate technician.

### 4. Technician Maintenance

Technicians access their own authenticated workspace and view only their assigned maintenance jobs.

They can inspect reported issues, update progress, record maintenance notes, upload repair evidence, and mark completed work as resolved.

### 5. Independent Verification

A technician cannot independently close a complaint.

After the technician marks a job as resolved, the manager reviews the maintenance notes and submitted evidence.

The manager can:

- Approve the repair and close the complaint.
- Reject the repair with a reason, reopening the complaint for further work.

### 6. Monitoring and Analytics

The management dashboard provides an overview of registered water points and maintenance activities.

Interactive maps and analytics help managers understand complaint distribution, maintenance status, technician workload, and repair trends.

## Core Features

| Feature | Description |
|---|---|
| Water Point Management | Register, update, and manage community water points. |
| QR Code Generation | Generate a unique QR code for each registered water point. |
| Public Complaint Reporting | Allow citizens to report issues without mandatory registration. |
| Secure Complaint Tracking | Let citizens track their own complaints using a secure tracking token. |
| Photo Evidence | Collect photographs with fault reports and maintenance updates. |
| Complaint Management | Review, prioritize, and manage incoming reports. |
| Technician Assignment | Assign maintenance jobs to authorized technicians. |
| Maintenance Updates | Record progress, notes, and repair evidence. |
| Repair Verification | Require independent manager approval before complaint closure. |
| Reopening Workflow | Reopen unsuccessful repairs with a recorded rejection reason. |
| Activity History | Maintain a history of important actions and status changes. |
| Interactive Map | Visualize registered water points geographically. |
| Analytics Dashboard | Monitor complaint trends and maintenance performance. |
| Role-Based Portals | Provide separate interfaces for managers and technicians. |

## User Roles

### Citizen

- Access the reporting form through a water point's QR code.
- Submit a maintenance complaint without logging in.
- Attach supporting photographs.
- Receive a complaint reference.
- Securely track their own complaint.

### Manager

- Authenticate through the manager portal.
- Register and manage water points.
- Generate and access water point QR codes.
- Review and prioritize complaints.
- Assign technicians.
- Monitor maintenance progress.
- Verify, reject, or reopen completed repairs.
- Access dashboard analytics and activity history.
- Manage technician access.

### Technician

- Authenticate through the technician portal.
- View only assigned maintenance jobs.
- Inspect reported issues.
- Update maintenance progress.
- Add maintenance notes.
- Upload repair evidence.
- Mark maintenance work as resolved for manager verification.

## Complaint Lifecycle

The system follows a structured complaint lifecycle:

`Submitted → Under Review → Assigned → In Progress → Resolved → Verified / Closed`

Additional states support the exception workflow:

- **Rejected:** A complaint is rejected with a recorded reason when it is invalid or unsupported.
- **Reopened:** A repair is returned for further work when verification fails.

**Important:** `Resolved` and `Verified / Closed` represent different stages. A technician marking work as resolved does not automatically close the complaint. Final closure requires manager verification.

## Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend Framework | Next.js (App Router) | Application structure and routing |
| UI Library | React | Component-based user interfaces |
| Language | TypeScript | Type-safe development |
| Styling | Tailwind CSS | Responsive interface styling |
| UI Components | shadcn/ui and Radix UI | Accessible interface components |
| Backend | Next.js Server Actions and Route Handlers | Application logic and server-side operations |
| Database | Supabase PostgreSQL | Relational data management |
| Authentication | Supabase Auth | Manager and technician authentication |
| Authorization | PostgreSQL Row Level Security | Data access protection |
| File Storage | Supabase Storage | Complaint photographs and repair evidence |
| Maps | Leaflet and OpenStreetMap | Interactive water-point mapping |
| QR Codes | qrcode | QR code generation |
| Charts | Recharts | Dashboard analytics |
| Validation | Zod | Input validation |
| Unit Testing | Vitest | Business logic testing |
| End-to-End Testing | Playwright | User workflow testing |
| Deployment | Vercel | Application hosting |
| Version Control | Git and GitHub | Source code management |

## System Architecture

Paani Alert follows a modular monolithic architecture.

The application is organized into four logical layers:

1. **Presentation Layer:** Next.js and React interfaces for citizens, managers, and technicians.
2. **Application Layer:** Server Actions, Route Handlers, validation, and maintenance business rules.
3. **Data Layer:** Supabase PostgreSQL database and Supabase Storage.
4. **Authentication and Authorization Layer:** Supabase Auth, server-side role checks, and PostgreSQL Row Level Security.

This structure keeps application logic organized while avoiding unnecessary distributed-system complexity.

## Security and Access Control

Security and role separation are important parts of Paani Alert.

The application includes:

- Separate authentication and access permissions for managers and technicians.
- Server-side authorization checks for protected operations.
- PostgreSQL Row Level Security policies.
- Restricted technician access to assigned maintenance jobs.
- Public complaint submission without requiring citizen accounts.
- Secure complaint tracking using individual tracking tokens.
- Server-side validation of submitted data.
- Protected handling of complaint photographs and repair evidence.
- Server-only handling of privileged Supabase credentials.
- Activity history for important operational actions.

Sensitive database operations and privileged credentials are not intended to be exposed to the browser.

## Getting Started

Follow these steps to run Paani Alert locally.

### Prerequisites

Make sure you have:

- Node.js 20.9 or later.
- npm.
- A Supabase project.
- Git.

### 1. Clone the Repository

```bash
git clone https://github.com/Naveed786Ahmed/paani-alert.git
```

Navigate into the project directory:

```bash
cd paani-alert
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a local environment file by copying the example:

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env.local
```

**macOS / Linux:**

```bash
cp .env.example .env.local
```

Open `.env.local` and configure the required Supabase credentials and application URL.

See [Environment Variables](#environment-variables) below.

### 4. Configure Supabase

Create a Supabase project and configure:

- PostgreSQL database schema and migrations included in the repository.
- Supabase Authentication.
- Required database Row Level Security policies.
- Storage buckets and their access policies.

Configure the appropriate manager and technician profiles for local evaluation.

Never use production credentials or expose privileged keys in client-side code.

### 5. Start the Development Server

```bash
npm run dev
```

Open the application:

```text
http://localhost:3000
```

The application should now be available locally.

## Environment Variables

The project includes an `.env.example` file.

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable/anonymous key. |
| `NEXT_PUBLIC_APP_URL` | Yes | Canonical application URL used for QR reporting links and authentication redirects. |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | Server-only privileged key for manager-controlled technician invitation workflows. |
| `TEST_MANAGER_EMAIL` | Optional | Manager account for Playwright evaluation. |
| `TEST_MANAGER_PASSWORD` | Optional | Manager test account password. |
| `TEST_TECHNICIAN_EMAIL` | Optional | Technician account for Playwright evaluation. |
| `TEST_TECHNICIAN_PASSWORD` | Optional | Technician test account password. |
| `TEST_NO_PROFILE_EMAIL` | Optional | Test account without a profile. |
| `TEST_NO_PROFILE_PASSWORD` | Optional | Password for the no-profile test account. |

**Security Notes:**

- Never commit `.env.local`, `.env.test`, or other files containing real credentials.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` through a `NEXT_PUBLIC_` variable.
- Keep test credentials in an untracked local `.env.test` file.
- Use the production application URL for `NEXT_PUBLIC_APP_URL` when deploying.

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the local development server. |
| `npm run build` | Create a production build. |
| `npm run start` | Start the production server. |
| `npm run lint` | Run ESLint checks. |
| `npm run typecheck` | Run TypeScript checks. |
| `npm run test` | Execute unit and integration tests with Vitest. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run test:e2e` | Execute end-to-end tests with Playwright. |

## Testing

Paani Alert includes automated tests to validate important application behavior and maintenance workflows.

### Unit and Integration Tests

Run:

```bash
npm run test
```

These tests help validate application logic, input handling, access rules, and important maintenance operations.

### End-to-End Tests

Run:

```bash
npx playwright install
npm run test:e2e
```

End-to-end tests cover critical user journeys through the application.

Configure the optional test account variables and required Supabase test environment before running authenticated end-to-end scenarios.

### Code Quality Checks

Run:

```bash
npm run lint
npm run typecheck
npm run build
```

These commands check code quality, TypeScript correctness, and production build compatibility.

## Deployment

Paani Alert is deployed on Vercel.

**Production Application:**

https://paani-alert-nu.vercel.app/

For a separate deployment:

1. Push the project to a GitHub repository.
2. Import the repository into Vercel.
3. Configure the required environment variables.
4. Connect the appropriate Supabase project.
5. Verify database policies, authentication redirects, and storage permissions.
6. Set `NEXT_PUBLIC_APP_URL` to the deployed application URL.
7. Deploy the application.
8. Test public QR reporting and authenticated manager and technician workflows.

Ensure that the production QR codes resolve to the deployed application rather than a local development URL.

## Project Structure

The repository is organized around the following major directories:

```text
paani-alert/
│
├── public/
│   └── images/
│
├── specs/
│
├── src/
│   ├── app/
│   ├── components/
│   └── lib/
│
├── supabase/
│
├── tests/
│
├── .env.example
├── .gitignore
├── AGENTS.md
├── client-brief.md
├── TECH-REQUIREMENTS.md
├── package.json
├── playwright.config.ts
├── vitest.config.ts
├── next.config.ts
└── README.md
```

The structure separates application code, reusable components, specifications, database resources, and automated tests.

## Project Scope and Limitations

Paani Alert is an independently developed application and an MVP demonstrating a structured water-point maintenance workflow.

A few important distinctions:

- The initial evaluation includes selected water-point locations in Karachi.
- Listed sample water-point locations and their operational statuses should not be interpreted as independently verified live operational records.
- The project does not currently represent an officially adopted or commissioned system by Saylani Welfare International Trust.
- The application does not independently diagnose water quality or guarantee drinking-water safety.
- Actual organizational integration, operational deployment, and access to real maintenance records would require authorization and coordination with the relevant organization.

The platform is designed to provide a foundation that can be extended and adapted to additional water points and maintenance teams.

## Acknowledgements

Developed during **CodeStorm Karachi - Hack Day 2026**, organized by Saylani Welfare International Trust at Naya Nazimabad IT Park, Karachi.

Special appreciation to the organizations and communities supporting the event and developer ecosystem:

- Saylani Welfare International Trust
- Major League Hacking (MLH)
- Google Cloud
- Google
- Devpost

Thanks to the teachers, mentors, organizers, and everyone who contributed to making this hackathon a valuable learning and building experience.

---

<p align="center">
  <strong>Paani Alert</strong><br />
  A structured approach to community water point maintenance.
  <br /><br />
  <a href="https://paani-alert-nu.vercel.app/">Live Application</a>
  &nbsp; · &nbsp;
  <a href="https://github.com/Naveed786Ahmed/paani-alert">GitHub Repository</a>
</p>
