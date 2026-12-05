# Test Users & Seeded Data (Non-Production Test Accounts Only)

All accounts below were created exclusively for QA/SDET testing against the local development environment (`http://localhost:5173` / `http://localhost:5000/api/v1`). No real user data, real credentials, or JWT tokens are stored in this file.

| Label | Name | Email | Password | User ID | Seeded Suite ID |
|---|---|---|---|---|---|
| User A (Primary Owner) | QA User Alpha | `qa.user.a.testnexa@example.com` | `TestNexa@QA2026!` | `3bd95bc0-04a5-4b72-a483-124ddd090fdb` | `0a104725-e84c-4a54-9cf8-231e8d096323` |
| User B (Isolation Peer) | QA User Beta | `qa.user.b.testnexa@example.com` | `TestNexa@QA2026!` | `3da2d2b0-ae1f-489b-8997-4fd36200290b` | `c21e04d4-6998-4430-96c4-64219cb47e7a` |

## Additional Ephemeral Test Accounts (Created During Test Execution)
- Rate limit & registration negative test accounts use `@example.com` addresses generated at runtime with timestamp suffixes.
- Viewer/Editor/Owner RBAC checks use an organization created under User A with User B invited as `viewer` / `editor` where applicable.
