# Enterprise Goal Setting & Tracking Portal - Blueprint

> [!NOTE]
> This document serves as the complete architectural, technical, and strategic blueprint for the Goal Setting & Tracking Portal hackathon project. It is optimized for speed, scalability, and "wowing" the judges.

---

## 1. Business Requirements Analysis

The system requires a robust, scalable, and intuitive portal for enterprise performance management. The core constraints are mathematical (weightages sum to 100%, min 10% per goal, max 8 goals) and state-driven (locked goals, approval chains). The primary challenge in a hackathon is balancing complex business logic (RBAC, workflows) with an impressive, bug-free UI.

## 2. Module Breakdown & 3. Feature Categorization

| Category | Features |
| :--- | :--- |
| **Must-Have** (MVP Core) | JWT Auth/RBAC, Goal CRUD, Weightage Validation (100%), Manager Approval Workflow, Basic Progress Tracking, Goal Locking mechanism. |
| **Important** (Refinement) | Quarterly check-ins, Manager/Employee dashboards, Shared Goals (read-only mapping). |
| **Bonus** (Judge Pleasers) | Visual Analytics Dashboard (Recharts), Audit Trail (History of edits), Escalation System (Auto-flag overdue approvals). |
| **Risky** (Avoid/Mock) | Real-time WebSockets (mock with polling or SWR), Email/Slack integrations (simulate in UI), Custom PDF Report Generation. |

---

## 4. System Architecture & 6-8. Tech Stack Strategy

### Recommended Stack: Next.js + Supabase + Prisma + Tailwind + ShadCN UI

| Technology | Role | Why it wins hackathons |
| :--- | :--- | :--- |
| **Next.js (App Router)** | Full-stack framework | Server Actions eliminate boilerplate API code. Instant routing. |
| **Supabase (PostgreSQL)** | Database & Auth | Out-of-the-box JWT Auth. Scalable Postgres. RLS for security. |
| **Prisma** | ORM | Type-safe queries catch bugs at compile time. Auto-generated schemas. |
| **Tailwind CSS + ShadCN UI** | Styling & Components | Premium, accessible, enterprise-grade UI components in seconds. |
| **Zustand** | State Management | Extremely lightweight, no boilerplate compared to Redux. |

**Comparison vs. Alternatives:**
- *MERN (Mongo, Express, React, Node)*: Requires writing repetitive API routes, manual auth, and lacks strict relations (MongoDB is bad for relational workflows like approvals and audit trails).
- *Next.js + Postgres*: Superior for relational data (Users -> Goals -> Approvals -> Audits). Next.js reduces the need for a separate backend repo, doubling team speed.

---

## 9. Project Structure & Strategy

```text
/src
  /app                 # Next.js App Router (Pages & API)
    /(auth)            # Login/Register
    /(dashboard)       # Protected routes (Employee, Manager, Admin)
  /components
    /ui                # ShadCN components
    /features          # Domain-specific (GoalForm, ProgressChart)
  /lib
    /prisma            # DB Client
    /supabase          # Auth client
    /validations       # Zod schemas (100% weightage logic)
  /actions             # Next.js Server Actions (Mutations)
  /store               # Zustand state
```

> [!TIP]
> **Reusable Strategy**: Use `zod` for shared schema validation between frontend forms and backend server actions. Create a universal `DataTable` component for goals, audits, and users.

---

## 10. User Journeys & 11. Workflows

### User Journeys
- **Employee**: Logs in -> Views current cycle -> Drafts goals (validates 100%) -> Submits for approval -> Updates quarterly progress.
- **Manager**: Logs in -> Dashboard highlights pending approvals -> Reviews goals -> Approves/Rejects with comments -> Views team roll-up progress.
- **Admin/HR**: Logs in -> System overview -> Manages users -> Views system-wide analytics and escalations.

### Core Workflows Step-by-Step

**1. Goal Creation & Validation**
1. User adds goals. UI dynamically sums weightage.
2. If sum $\neq$ 100%, submit button is disabled. Max 8 goals enforced by UI list limits.
3. On submit, Zod validates payload, Server Action saves to DB as `status: DRAFT`.

**2. Goal Approval & Locking**
1. Employee clicks "Submit for Review" $\rightarrow$ status becomes `PENDING_APPROVAL`.
2. Manager sees notification. Reviews and clicks "Approve".
3. Status changes to `APPROVED`. Database trigger or application logic sets `is_locked: true`. Updates to title/weightage are now rejected.

**3. Quarterly Updates & Check-ins**
1. Employee inputs Q1/Q2/Q3/Q4 achievement %.
2. System calculates `Progress = (Achievement % * Weightage) / 100`.
3. Manager adds text check-in notes.

**4. Audit Trail & Escalations (Bonus)**
1. Every Server Action (Update, Approve) writes a log to `AuditTrail` table.
2. Cron job (or simple DB view) identifies goals in `PENDING_APPROVAL` for > 7 days $\rightarrow$ flags as `ESCALATED`.

---

## 12. Module Breakdown & 13. Dependencies

1. **Auth & RBAC Module** (Base)
2. **Goal Engine Module** (Depends on Auth)
3. **Approval Engine Module** (Depends on Goal Engine)
4. **Tracking Module** (Depends on Approval Engine)
5. **Analytics Module** (Depends on Tracking Module)

---

## 15. High-Level Database Entities (PostgreSQL via Prisma)

```mermaid
erDiagram
    User ||--o{ Goal : creates
    User ||--o{ Goal : manages
    Goal ||--o{ ProgressUpdate : tracks
    Goal ||--o{ AuditLog : generates
    Goal }o--o{ Goal : shared_with

    User {
        id UUID PK
        role ENUM(EMPLOYEE, MANAGER, ADMIN)
        manager_id UUID FK
    }
    Goal {
        id UUID PK
        user_id UUID FK
        title String
        weightage Int
        status ENUM(DRAFT, PENDING, APPROVED, REJECTED)
        is_locked Boolean
    }
    ProgressUpdate {
        id UUID PK
        goal_id UUID FK
        quarter ENUM(Q1, Q2, Q3, Q4)
        achievement_percent Int
        manager_comment Text
    }
    AuditLog {
        id UUID PK
        entity_id UUID
        action String
        timestamp DateTime
    }
```

---

## 16. Required APIs (Next.js Server Actions)

- `createGoal(data)`: Validates 10% min, 100% total, max 8.
- `submitForApproval(userId, cycleId)`: Locks draft.
- `reviewGoal(goalId, status, comment)`: Manager action.
- `logProgress(goalId, quarter, percentage)`: Updates tracking.
- `getDashboardMetrics(role, userId)`: Aggregates data.

---

## 17. UI Pages & 18. Dashboard Layouts

- `/login`
- `/dashboard` (Role-based redirect)
  - **Employee**: "My Goals" List, Progress Ring Chart, Action Items (e.g., "Submit Q2 update").
  - **Manager**: "Team Overview" Bar charts, "Pending Approvals" Table.
  - **Admin**: "Company Alignment" Scatter plots, Escalation Table.
- `/goals/create` (Wizard UI with dynamic weightage counter at the bottom)
- `/goals/[id]` (Detailed view with timeline/audit trail on the right sidebar)

---

## 19. Analytics Ideas Judges Will Love

- **"Company Alignment Matrix"**: A scatter plot showing Employee Performance vs. Goal Completion.
- **"The Escalation Heatmap"**: A calendar view showing bottlenecks in managerial approvals.
- **"Weightage Distribution Radar"**: A radar chart showing if an employee is over-indexed on one type of goal.

---

## 20. MVP Strategy & 21. Timeline (Hackathon Format: 48 Hours)

- **Hours 0-4**: Schema design, Supabase setup, Next.js scaffolding, Auth.
- **Hours 4-12**: Employee flow (CRUD goals, 100% validation logic).
- **Hours 12-20**: Manager flow (Approvals, RBAC routing).
- **Hours 20-28**: Progress tracking & Quarterly updates.
- **Hours 28-36**: Analytics Dashboards (Recharts) & Audit Trail.
- **Hours 36-48**: UI Polish (Shadcn styling, Framer Motion animations), seed realistic dummy data, Pitch prep.

---

## 22. Team Task Distribution

- **Member 1 (Frontend/UI)**: Shadcn integration, forms, Recharts dashboards, responsive layouts.
- **Member 2 (Backend/Logic)**: Prisma schemas, Server Actions, Validation logic, Supabase Auth, complex queries.
- **Member 3 (Product/Integration)**: Connecting UI to Actions, Auth wrappers, seeding DB with rich presentation data, testing constraints.

---

## 24. Deployment Architecture

- **Frontend & Serverless APIs**: Vercel (Auto-deploys from GitHub, zero config).
- **Database & Auth**: Supabase Cloud (PostgreSQL pooler + GoTrue Auth).
> [!TIP]
> This serverless architecture ensures the app will NEVER go down during a demo, and requires zero DevOps time.

---

## 25. Risk Analysis

> [!WARNING]
> **Biggest Technical Risk**: Handling complex state when weightages change. *Mitigation:* Use strict `Zod` validation on both Client and Server. Do not rely solely on UI validation.
> 
> **Biggest UI Risk**: Cluttered dashboards. *Mitigation:* Use ShadCN tabs and slide-overs (Sheet component) to hide complex forms. Keep the main view strictly for KPIs.
> 
> **Biggest Workflow Risk**: Getting stuck in approval loops. *Mitigation:* Allow Admins a "Force Override" capability in case of bugs during the demo.
> 
> **Biggest Demo-Day Risk**: Empty-looking application. *Mitigation:* Write a powerful `seed.ts` script to generate 50 users, 200 goals, and realistic approval histories. A populated app wins hackathons.

## User Review Required
Please review this Phase 1 Architecture Blueprint. If you approve, we can proceed to setup the repository, configure the Next.js + Supabase environment, and begin Phase 2: Execution. Do you agree with this stack and structure?
