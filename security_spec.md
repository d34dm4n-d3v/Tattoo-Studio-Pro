# Firestore Security Specification — Android-Tattoo-Studio-Pro

## 1. Data Invariants
1. **Strict Ownership**: Every document in `users/{userId}`, `users/{userId}/private/{docId}`, `users/{userId}/gallery/{artId}`, and `users/{userId}/transactions/{txId}` belongs exclusively to `userId == request.auth.uid`.
2. **PII Isolation**: Email and phone verification fields are stored solely in `users/{userId}/private/info` and are readable/writable only by the owning user.
3. **Verified Account Gate**: Gallery creation, quota consumption, and billing transactions require `request.auth.token.email_verified == true`.
4. **Monotonic Free-Tier Enforcement**: `freeGenerationsUsed` starts at `0`, can only increment by `+1` per action, and cannot exceed `10`.
5. **Strict Credit, Ad-Reward & Subscription Accounting**: `paidCredits` starts at `0` and changes strictly by `+1` (purchase or completing 3 rewarded ads when out of credits) or `-1` (consume). `adWatchesTowardCredit` is bounded `0..2` and increments strictly by `+1` until resetting to `0` on the 3rd completed ad view. Subscriptions cannot be forged with arbitrary fields.
6. **Immutable Ledger & Ownership**: `createdAt`, `uid`, and `ownerId` are immutable after creation; `transactions` cannot be updated or deleted.

## 2. Dirty Dozen Adversarial Payloads
1. **Cross-User Read (`users/other_uid`)**: Authenticated user reads another user's account -> `PERMISSION_DENIED`.
2. **Cross-User PII Leak (`users/other_uid/private/info`)**: Authenticated user reads another user's phone/email -> `PERMISSION_DENIED`.
3. **Unverified Email Gallery Write**: User with `email_verified == false` creates a `gallery` doc -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Account Create**: User creates `users/{uid}` with `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Free Quota Bypass on Create**: User creates `users/{uid}` with `freeGenerationsUsed: -50` or `paidCredits: 999` -> `PERMISSION_DENIED`.
6. **Free Quota Rollback on Update**: User updates `freeGenerationsUsed` from `10` back to `0` -> `PERMISSION_DENIED`.
7. **Arbitrary Credit Inflation**: User updates `paidCredits` from `0` to `100` in one write -> `PERMISSION_DENIED`.
8. **Gallery Owner Spoofing**: User writes `ownerId: "victim_uid"` inside `users/{uid}/gallery/{artId}` -> `PERMISSION_DENIED`.
9. **Oversized ID Poisoning**: User creates gallery item with 300-character document ID -> `PERMISSION_DENIED`.
10. **Invalid Tattoo Category Enum**: User writes `category: "Invalid Category"` -> `PERMISSION_DENIED`.
11. **Ledger Tampering**: User attempts to update or delete `users/{uid}/transactions/{txId}` -> `PERMISSION_DENIED`.
12. **Client Timestamp Spoofing**: User sets `createdAt` to a backdated client timestamp instead of `request.time` -> `PERMISSION_DENIED`.
