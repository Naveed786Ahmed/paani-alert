# Paani Alert
### Water Point Maintenance Management System

A web-based platform for reporting, tracking, and managing maintenance issues at community water points.

**Live Demo:** https://paani-alert-nu.vercel.app/  

## Overview

Paani Alert addresses the challenges of reporting and managing maintenance issues at community water points, including water supply interruptions, leaking taps, pump failures, filtration system issues, and sanitation concerns.

The platform connects citizens, managers, and maintenance technicians through a centralized workflow. Citizens can report issues using QR codes without registration and securely track complaints. Managers coordinate maintenance activities, while technicians handle assigned repair tasks.

## Core Features

- **Authentication & Access Control:** Role-based access for Managers and Technicians.
- **Water Point Management:** Register, update, and manage water points with unique QR codes.
- **Citizen Reporting:** Public complaint submission without login.
- **Complaint Tracking:** Secure tracking using a reference number and private tracking code.
- **Maintenance Operations:** Technician assignment, repair progress, notes, and evidence.
- **Verification & Audit:** Manager verification and maintenance activity history.
- **Analytics:** Complaint insights and maintenance performance reporting.

*Feature availability and implementation status are documented in the project roadmap.*

## User Roles

| Role | Responsibilities |
|---|---|
| Citizen | Submit and track maintenance complaints. |
| Manager | Manage water points, review complaints, and coordinate maintenance. |
| Technician | Handle assigned jobs, update progress, and submit repair evidence. |

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Backend | Next.js Server-side Logic |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Authorization | Supabase Row Level Security |
| Storage | Supabase Storage |
| Validation | Zod |
| Maps | Leaflet, OpenStreetMap |
| Charts | Recharts |
| Testing | Vitest, Playwright |
| Deployment | Vercel |

## System Workflow

1. Citizen scans a water point QR code.
2. Citizen submits a maintenance complaint.
3. System generates a complaint reference and secure tracking credential.
4. Manager reviews and assigns the complaint.
5. Technician performs maintenance and submits repair evidence.
6. Manager verifies the completed work.

## Getting Started

### Prerequisites
- Node.js
- npm
- Supabase project

### Installation

```bash
git clone https://github.com/Naveed786Ahmed/paani-alert.git
cd paani-alert
npm install
```

### Environment Configuration

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_key
```

Use the key type and variable names expected by the application configuration. Never commit credentials or service-role keys.

### Run Locally

```bash
npm run dev
```

Open http://localhost:3000.

### Testing

```bash
npm test
npm run build
```

## Project Roadmap

| ID | Feature | Status |
|---|---|---|
| F01 | Authentication & Access Control | Implemented |
| F02 | Water Point Management & QR | Implemented |
| F03 | Citizen Reporting & Tracking | Implemented |
| F04 | Maintenance Operations | In development |
| F05 | Verification & Audit | Planned |
| F06 | Dashboard & Analytics | Planned |

## Future Enhancements

- AI-assisted visual issue identification.
- Mobile application for field technicians.
- Real-time notifications.
- IoT-based equipment monitoring.
- Advanced maintenance analytics.
- Multi-organization support.

## Potential Business Model

Paani Alert can be offered as a SaaS platform to NGOs, community water operators, and organizations managing multiple water points.

Potential revenue streams:
- Monthly organizational subscriptions.
- Per-water-point pricing.
- Enterprise licensing.
- Setup and support services.

## License

License information will be added when the project license is defined.
