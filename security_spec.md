# Security Specification — CCLS Aïn M'lila HRIS

## 1. Data Invariants
1. Every document inside `/workspaces/{ownerUid}` MUST have `ownerId == request.auth.uid == ownerUid` on create, update, read, list, and delete.
2. All document IDs (`ownerUid`, `siteId`, `empId`, `attKey`, `absId`, `misId`, `contractId`, `awardId`, `metaId`, `auditId`) MUST match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
3. Timestamps (`createdAt`, `updatedAt`) MUST equal `request.time`. On update, `createdAt` and `ownerId` are immutable.
4. Subcollection writes require the parent `/workspaces/{ownerUid}` document to exist (Master Gate).
5. Employee PII (`phone`, `ccp`) is strictly isolated to the workspace owner (and verified bootstrapped admin `ferdjiouisalah@gmail.com` with `email_verified == true`).
6. Absence codes MUST be in `['P', 'A', 'AJ', 'CA', 'CM', 'CE', 'MAT', 'M']`.
7. Audit log entries are append-only (no client `update` allowed).
8. Unbounded arrays are prohibited; `notes` and `certs` <= 30 items, `codes` == 31 items, `hiddenAwardEmpIds` <= 200 items, `kpis` and `charts` <= 30 items.

## 2. Dirty Dozen Adversarial Payloads
1. **Cross-tenant read**: User B attempts `get /workspaces/userA/employees/e1` → DENIED.
2. **OwnerId spoofing**: User A creates `/workspaces/userA/employees/e99` with `ownerId: "userB"` → DENIED.
3. **Unverified email spoof**: Request with `email: "ferdjiouisalah@gmail.com"` and `email_verified: false` → DENIED.
4. **Shadow/ghost field**: Create employee with extra field `isAdmin: true` → DENIED (`hasOnly`).
5. **Client timestamp forgery**: Create site with `createdAt: "2020-01-01T00:00:00Z"` → DENIED (`== request.time`).
6. **ID poisoning**: Create site with 300-char ID or spaces → DENIED (`isValidId`).
7. **Invalid leave code**: Create absence with `code: "INVALID_CODE"` → DENIED (`enum`).
8. **Type poisoning on update**: Update `childrenCount` to `"lots"` string → DENIED (`isValidEmployee`).
9. **Oversized string DoS**: Create absence with 5000-char `reason` → DENIED (`size() <= 300`).
10. **Audit log tampering**: Update an existing `/workspaces/userA/audit/a1` document → DENIED (`allow update: if false`).
11. **Unauthenticated list scrape**: Unauthenticated `list /workspaces/userA/employees` → DENIED.
12. **Orphaned subcollection write**: Write `/workspaces/userA/sites/s1` when parent workspace doc does not exist → DENIED (`exists(workspacePath)`).
