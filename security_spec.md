# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Strict RBAC**: Only verified admins (`admins/{uid}` or verified bootstrap email `janakdhami133@gmail.com`) may modify gym settings, membership plans, payments, or assign roles.
2. **No Self-Privilege Escalation**: Users creating their own `/users/{uid}` profile may only set `role: 'member'`, unless an admin-issued `/trainerInvites/{email}` exists for their verified email (`role: 'trainer'`) or they are the verified bootstrap admin.
3. **PII Isolation**: Collections holding personal contact details (`/users`, `/members`, `/trainers`) restrict reads (`get` and `list`) strictly to the record owner, assigned trainer (for members only), or admin. No blanket `isSignedIn()` reads on PII.
4. **Active Member Attendance Gate**: Check-ins in `/attendance` require `exists(/members/{memberId})` AND `get(/members/{memberId}).data.status == 'active'`. Expired or inactive members cannot check in.
5. **Payment Confirmation Integrity**: Only admins may mark a payment `'paid'`, and `confirmedByUid` must equal `request.auth.uid`.
6. **Temporal Integrity & Immutability**: `createdAt` and `updatedAt` use `request.time`. `createdAt` and `uid`/`memberId` ownership keys remain immutable on updates.
7. **Volumetric Bounds**: Every string field enforces `.size() <= MAX` and arrays enforce `.size() <= MAX`. Document IDs match `^[a-zA-Z0-9_\-]+$` and `<= 128` chars.

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Role Escalation**: Unprivileged user sends `{ uid: attackerUid, role: 'owner', ... }` to `/users/{attackerUid}` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: Request with `email: 'janakdhami133@gmail.com'` and `email_verified: false` writes to `/settings/gym` -> `PERMISSION_DENIED`.
3. **Ghost Shadow Field**: User updates `/members/{id}` adding `{ isVerified: true }` -> `PERMISSION_DENIED`.
4. **Blanket List Scraping**: Member executes unfiltered `getDocs(collection(db, 'members'))` or `getDocs(collection(db, 'payments'))` -> `PERMISSION_DENIED`.
5. **Expired Member Check-in**: Check-in created for a member whose `status == 'expired'` -> `PERMISSION_DENIED`.
6. **Orphaned Attendance Record**: Attendance created referencing non-existent `memberId: 'ghost_999'` -> `PERMISSION_DENIED`.
7. **Member Self-Paid Bypass**: Member updates `/payments/{paymentId}` setting `status: 'paid'` -> `PERMISSION_DENIED`.
8. **1MB String Exhaustion**: Attacker writes a 900KB string into `fullName` or `address` -> `PERMISSION_DENIED`.
9. **ID Path Poisoning**: Attacker writes to `/members/invalid$id..slash` or 200-char ID -> `PERMISSION_DENIED`.
10. **Client Timestamp Tampering**: Client submits `createdAt: new Date('2020-01-01')` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
11. **Cross-Member Workout Tampering**: Member A updates Member B's `/workouts/{workoutId}` -> `PERMISSION_DENIED`.
12. **Trainer Salary Snooping**: Member attempts `get` on `/trainers/{trainerId}` containing trainer salary and phone -> `PERMISSION_DENIED`.
