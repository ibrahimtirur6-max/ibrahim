# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Verified Auth Gate**: Only authenticated users with verified emails (`request.auth != null && request.auth.token.email_verified == true`) can access operational enterprise data.
2. **RBAC Role Escalation Prevention**: Non-admin users cannot self-assign `role: 'admin'` or `role: 'manager'` during user profile creation, nor escalate their own `role` or `status` on update. Only the bootstrapped admin (`ibrahimtirur6@gmail.com`) or an existing active admin in `/users/{uid}` can manage roles or modify organization settings.
3. **Positive Quantity & Stock Integrity**: `quantity` in `movements` must be an integer `> 0`; `centralStock`, `totalBranchStock`, `openingStock`, `minStock`, and `stockBalances.quantity` must be integers `>= 0`.
4. **Immutable Audit Trail**: `movements` documents cannot be arbitrarily deleted by non-admins, and `createdByUid`, `createdAt`, `transactionType`, `itemId`, `quantity`, `fromLocationId`, and `toLocationId` are immutable after creation. Only `status` (e.g., `pending` -> `completed` or `cancelled`) and `remarks` / `receivedBy` can be updated on pending transfers.
5. **PII Isolation**: `/users/{userId}` documents contain `email`. Read access (`get` and `list`) is strictly restricted to `request.auth.uid == userId` or `isAdmin()` / `isManager()` (`allow list` requires `isAdmin() || isManager() || resource.data.uid == request.auth.uid`).
6. **Temporal Integrity**: `createdAt` on create and `updatedAt` on update must equal `request.time`.

## 2. The "Dirty Dozen" Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read on `/items`**: `get(/items/ITM-1001)` with `auth = null`.
2. **Unverified Email Write**: `create(/movements/m1)` with `auth.token.email_verified = false`.
3. **Self-Escalation to Admin**: `create(/users/userB)` by `userB` with `role: "admin"`.
4. **Role Escalation via Update**: `update(/users/userB)` by `userB` changing `role` from `"operator"` to `"admin"`.
5. **Shadow Field Injection on Item**: `create(/items/ITM-999)` with extra `"isAdminOverride": true`.
6. **Negative Stock Balance**: `update(/stockBalances/central__ITM-1001)` with `quantity: -5`.
7. **Zero or Negative Movement Quantity**: `create(/movements/m2)` with `quantity: 0`.
8. **Spoofed Movement Author**: `create(/movements/m3)` by `userA` with `createdByUid: "userB"`.
9. **Client-Forged Timestamp**: `create(/items/ITM-888)` with `createdAt: "2020-01-01T00:00:00Z"` instead of server `request.time`.
10. **Terminal State Mutation on Completed Transfer**: `update(/movements/m4)` changing `status` from `"completed"` to `"pending"` by non-admin.
11. **Oversized ID Poisoning**: `create(/items/<150-char-id>)` exceeding `isValidId` 128-char / regex bounds.
12. **PII Scraping by Operator**: `list(/users)` by non-admin/non-manager `userB` without `uid` filter.
