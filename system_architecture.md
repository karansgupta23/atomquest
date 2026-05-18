# AtomQuest - Phase 3 System Architecture & Core Engine

> [!IMPORTANT]
> This is the production-ready foundation blueprint for the AtomQuest Goal Setting & Tracking Portal. It covers full system architecture, database design, backend structures, APIs, and workflow constraints.

---

## 1. System Architecture Design

**Stack:** Next.js (App Router), Prisma, Supabase PostgreSQL, Tailwind + ShadCN
**Pattern:** Server-first with Next.js Server Actions for mutations and Server Components for data fetching.

### Request Lifecycle
1. **User Action:** User interacts with UI (e.g., "Submit Goal for Approval").
2. **UI Layer (Client Component):** Executes ShadCN form handlers + Zod for client-side validation. Calls a Next.js Server Action natively (`<form action={...}>`).
3. **API/Action Layer (Next.js Server Action):** 
   - Validates session via Supabase `getUser()`.
   - Strictly re-validates payload via Zod.
   - Enforces RBAC permissions based on DB User role.
4. **Service Layer:** Executes core business logic (e.g., 100% weightage validation, state transition logic).
5. **Data Layer (Prisma):** Executes an atomic database transaction updating the target entity, writing an `AuditLog`, and generating a `Notification`.
6. **Response:** Resolves via `revalidatePath('/dashboard')` for seamless, optimistic UI refreshes without full page reloads.

### Scalability Approach
- **Connection Pooling:** Supabase/PgBouncer handles Postgres max-connection scaling during high traffic.
- **Caching:** Next.js Route Cache and Data Cache prevents DB spam on read-heavy views (like generic system-wide OKRs).
- **Domain Modularity:** Business logic is isolated in `/services`, preventing Server Actions from becoming monolithic.

---

## 2. Database Design (Prisma)
*(See `prisma/schema.prisma` for the exact code implementation)*

**Design Highlights:**
- **RBAC Foundation:** `Role` enum (`EMPLOYEE`, `MANAGER`, `ADMIN`) natively on the `User` model.
- **Team & Hierarchy Structure:** Self-referencing `managerId` allows recursive org charts. `Team` model groups peers.
- **OKR Matrix:** 1 `Goal` $\rightarrow$ Many `KeyResult`. Allows precise tracking beyond simple percentages.
- **Workflow & History:** `AuditLog` captures JSON snapshots of every state change for HR compliance. `Comment` enables inline collaboration on Goals.
- **Soft Deletes Strategy:** `deletedAt` DateTime fields implemented on core entities to preserve analytics history when users leave or goals are cancelled.
- **Cascades & Indexes:** Hard cascading deletes enabled for Goal $\rightarrow$ Progress Updates, but restricted for Users to prevent data destruction. Strict indexing on IDs and `Goal.status` for performance.

---

## 3. Auth + RBAC System Design

**Strategy:**
- Supabase manages JWT issuance, auth states, and edge session cookies.
- Next.js Middleware intercepts the JWT cookie globally, verifying validity on Edge.
- Prisma `User` table acts as the source of truth for application RBAC and relations.

**Permission Matrix:**
| Resource / Action | Employee | Manager | Admin |
| :--- | :--- | :--- | :--- |
| **Own Goals** | Full CRUD (in DRAFT) | Read-only | Read / Override |
| **Team Goals** | Read-only | Approve / Reject / Comment | Read / Override |
| **System Data** | No Access | No Access | Full Control |

---

## 4. Core Backend Structure

```text
/src
  /actions            # Next.js Server Actions (The "Controllers")
    auth.actions.ts
    goal.actions.ts
    team.actions.ts
  /services           # Reusable Business Logic & Transactions
    goal.service.ts   # Core weightage/workflow engine
    audit.service.ts  # Centralized logging wrapper
  /lib
    prisma.ts         # Singleton DB client
    /supabase         # Client/Server/Middleware setups
  /validations        # Zod Schemas (Shared between Client and Server)
    goal.schema.ts
```

---

## 5. Core API Design (Server Actions)

Rather than REST endpoints, we use strictly typed Server Actions.

**Goal Creation (`createGoalAction`)**
- **Payload:** `{ title, description, weightage, cycle }`
- **Response:** `{ success: true, data: Goal } | { error: string }`
- **Logic:** Validates total weightage doesn't exceed 100%. Sets status to `DRAFT`.

**Goal Submission (`submitGoalForApprovalAction`)**
- **Payload:** `{ goalId }`
- **Response:** `{ success: boolean }`
- **Logic:** Asserts goal is `DRAFT`. Checks 100% rule for the specific cycle. If valid, update to `PENDING_APPROVAL`. Creates Notification for Manager.

**Goal Approval (`reviewGoalAction`)**
- **Payload:** `{ goalId, status: 'ACTIVE' | 'REJECTED', managerComment }`
- **Response:** `{ success: boolean }`
- **Logic:** Asserts actor is the specific user's Manager. Updates status. If `ACTIVE`, sets `isLocked = true`. Writes to `AuditLog`.

**Quarterly Check-In (`logQuarterlyProgressAction`)**
- **Payload:** `{ goalId, quarter: 'Q1', achievementPercent }`
- **Response:** `{ success: boolean }`
- **Logic:** Asserts goal is `ACTIVE`. Upserts `ProgressUpdate`.

---

## 6. Workflow Engine

**Goal State Machine Transitions:**
`DRAFT` $\rightarrow$ `PENDING_APPROVAL` $\rightarrow$ `ACTIVE` $\rightarrow$ `COMPLETED` | `CANCELLED`

- **Drafts:** Mutable by Employee.
- **Pending:** Immune to Employee edits. Awaiting Manager.
- **Active:** Locked payload (`isLocked = true`). Titles, weightages, and core targets become immutable to ensure tracking integrity.
- **Overrides:** Only Managers/Admins can forcibly unlock or reject a goal back to `DRAFT`.

---

## 7. Frontend Architecture Structure

```text
/src/app
  /(auth)
    /login/page.tsx
  /(protected)
    layout.tsx               # App Shell (Sidebar, Header, User Context)
    /dashboard
      /page.tsx              # Rollup Analytics & Pending Action Items
    /goals
      /page.tsx              # Data Table list view
      /[id]/page.tsx         # Deep OKR detail + Key Results UI
    /team
      /page.tsx              # Manager only: approvals queue & team rollup
```

**Component Strategy:**
- `components/ui/`: Dumb ShadCN components.
- `components/features/goals/`: Smart domain components (e.g., `GoalSubmissionForm`, `QuarterlyTracker`, `StatusBadge`).

---

## 8. Data Flow Design (Example: Approval Process)

1. **Submission:** Employee clicks "Submit to Manager".
2. **Action Fire:** `submitGoalForApprovalAction()` executes on Server.
3. **Transaction Context:** Prisma groups the following in an atomic transaction:
   - Verifies 100% rule.
   - Updates `Goal.status = PENDING_APPROVAL`.
   - Inserts `AuditLog` mapping the transition.
   - Inserts `Notification` targeting `user.managerId`.
4. **Resolution:** Next.js `revalidatePath('/goals')` executes.
5. **Re-render:** Server Component instantly serves updated UI with a locked "Pending" badge. Manager immediately sees the badge tick up on their dashboard without a page refresh.
