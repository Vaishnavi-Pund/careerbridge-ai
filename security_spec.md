# CareerBridge AI — Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: Every document lives under `/users/{userId}` and can only be read, listed, created, updated, or deleted when `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.uid == userId`. No blanket list rule exists on `/users`.
2. **Identity Integrity**: Every document stores `ownerId` matching both `request.auth.uid` and the `{userId}` path wildcard. `ownerId` and `createdAt` are immutable after creation.
3. **Parent Integrity**: Every subcollection document (`assessments`, `skillGapAnalyses`, `roadmaps`) requires the parent `/users/{userId}` profile document to exist on create. Every `milestones` document requires the parent `/users/{userId}/roadmaps/{roadmapId}` document to exist on create and its `roadmapId` field to match the path wildcard.
4. **Strict Timestamps & Bounds**: `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update. All string fields enforce `.size()` bounds matching `firebase-blueprint.json`, and all lists enforce `.size() <= MAX` plus first-element type checks when non-empty.
5. **Action-Based Updates & Terminal State Locking**: Updates only allow explicitly listed keys via `affectedKeys().hasOnly(...)`. Archived roadmaps cannot be modified (`existing().status != 'archived'`). Milestones cannot be modified once parent roadmap is archived.
6. **Zero Shadow Fields & Valid IDs**: Every single-document target checks `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars). Create checks combine `keys().hasAll(...)` and `keys().hasOnly(...)`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-User Profile Read**: User B attempts `get /users/userA`.
2. **Blanket User Listing**: Any user attempts `list /users`.
3. **Spoofed OwnerId on Profile Create**: User A writes `/users/userA` with `ownerId: "userB"`.
4. **Shadow Field Injection (Privilege Escalation)**: User A writes `/users/userA` adding `isAdmin: true`.
5. **Unverified Email Spoof**: Token with `email_verified: false` writes `/users/userA`.
6. **Forged Timestamp**: User A creates `/users/userA/assessments/a1` with client `createdAt` instead of `request.time`.
7. **Oversized String Attack (DoW)**: User A creates `/users/userA` with `careerGoals` of 5,000 characters (> 1,000 max).
8. **Unbounded Array Injection**: User A updates `/users/userA` with 50 items in `skills` (> 20 max).
9. **Path Variable Poisoning**: User A creates `/users/userA/roadmaps/bad$id!!` failing `isValidId()`.
10. **Immutable Field Mutation**: User A updates `/users/userA/roadmaps/r1` changing `ownerId` or `createdAt`.
11. **Value Poisoning on Whitelisted Key**: User A updates `/users/userA/roadmaps/r1` setting `progressPercent: "not-a-number"` or `999`.
12. **Archived Roadmap Mutation**: User A attempts to update `/users/userA/roadmaps/r1` after `status == 'archived'`.
