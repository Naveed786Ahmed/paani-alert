https://paani-alert-nu.vercel.app/

## Paani Alert — Water Point Maintenance Management System

Implemented core features (`F01`–`F06`):
- **F01:** Authentication & Access Control (`/login`, `/unauthorized`, role guards, RLS, Manager-controlled Technician Onboarding via `/manager/technicians`)
- **F02:** Water Point Management & QR (`/manager/water-points`, opt-in Leaflet click-to-pin coordinate picker synced with manual inputs)
- **F03:** Citizen Reporting & Secure Tracking (`/report/[waterPointId]`, `/track`)
- **F04:** Maintenance Operations (`/manager/complaints`, `/technician/jobs`)
- **F05:** Verification & Append-Only Audit Trail (`Approve & Close`, `Reject Verification`, `activity_logs`)
- **F06:** Dashboard, Analytics & Interactive Map (`/manager`, `/manager/analytics`) — server-computed non-PII metrics, `created_at` vs UTC `verified_at` date semantics, live Current Active Workload, `resolved_at - created_at` repair duration, and Leaflet/OpenStreetMap water-point map with all-time complaint counts and status/area filtering.

### Local Commands
```bash
npm run dev
npm test
npm run typecheck
npm run lint
npm run build
```
