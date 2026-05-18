# AtomQuest - Phase 4 Core Backend Engine

> [!IMPORTANT]
> The backend engine has been fully implemented using real API routes, Zod validation, Service classes, and Prisma transactions. 

## 1. Full Backend Folder Structure

I have implemented a clean, decoupled service-layer architecture inside your Next.js App Router:

```text
/src
  /app/api             # Next.js API Routes (Controllers)
    /auth
      /login/route.ts
      /register/route.ts
      /me/route.ts
    /goals
      /create/route.ts
      /my/route.ts
      /submit-for-approval/route.ts
      /approve/[goalId]/route.ts
  /server
    /middleware        # Auth & RBAC Guards
      auth.ts
    /services          # Business Logic
      goal.service.ts
      audit.service.ts
      notification.service.ts
      quarter.service.ts
    /validators        # Zod Schemas
      goal.validator.ts
    /utils             # API response formatting
      apiResponse.ts
```

## 2. API Response & Error Handling System

All APIs strictly follow your requested format. Handled centrally via `apiResponse.ts`.

**Success Format:**
```json
{
  "success": true,
  "data": { ... },
  "message": "Goal created successfully"
}
```

**Error Format:**
```json
{
  "success": false,
  "error": "Total weightage for cycle 2024-Q1 exceeds 100%",
  "code": "WORKFLOW_ERROR"
}
```

## 3. RBAC & Auth Middleware

I created `withAuth` middleware in `src/server/middleware/auth.ts`. It wraps API endpoints securely.

```typescript
// Example usage: Only Managers and Admins can approve
export const POST = withAuth(async (req, context, user) => {
  // Logic
}, ['MANAGER', 'ADMIN']); 
```
- It validates the Supabase JWT.
- It queries Prisma to ensure the user exists and isn't soft-deleted.
- It injects the `dbUser` object directly into the controller context to prevent direct DB fetching.

## 4. Workflow Engine Logic (`goal.service.ts`)

The business logic strictly enforces state transitions within **Prisma Atomic Transactions**. 
If any step fails (e.g., creating an audit log fails), the whole action rolls back.

**Workflow Enforcement Example (Submission):**
1. Validates goal belongs to user.
2. Validates goal is currently `DRAFT`.
3. Validates total weightage for the cycle doesn't exceed `100`.
4. Changes status to `PENDING_APPROVAL`.
5. Calls `auditLog` service to permanently log `SUBMITTED_FOR_APPROVAL`.
6. Calls `notification.service` to alert the user's manager.

**Quarterly Locking:**
Implemented in `QuarterService`, which batch updates all goals matching a `cycle` to `isLocked = true/false` directly in the database.

## 5. Example API Interactions

### Goal Creation
**POST `/api/goals/create`**
```json
{
  "title": "Increase MAU by 20%",
  "weightage": 50,
  "cycle": "2024-H1",
  "keyResults": [
    { "title": "Launch new onboarding", "targetValue": 1, "unit": "milestone" }
  ]
}
```
*Protected route, auto-assigns DRAFT status and injects your `userId`.*

### Submit for Approval
**POST `/api/goals/submit-for-approval`**
```json
{
  "goalId": "123e4567-e89b-12d3-a456-426614174000"
}
```
*Fails immediately if total cycle weight > 100 or if status isn't DRAFT.*

### Approve Goal (Manager)
**POST `/api/goals/approve/123e4567...`**
```json
{
  "managerComment": "Looks highly impactful. Approved."
}
```
*Protected by `['MANAGER', 'ADMIN']` RBAC. Validates that the executing manager is actually the user's manager.*

---

## What's Ready Now?
Your backend is officially capable of end-to-end goal tracking, approvals, notifications, and auditing. You can immediately begin fetching these APIs from your Frontend!
