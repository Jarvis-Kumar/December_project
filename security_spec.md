# Security Specification - AlgoEdit AI Studio

## Data Invariants
1. A **User** document (`users/{userId}`) must be owned by the authenticated user (`request.auth.uid == userId`), and clients cannot list `users` or mutate server-authoritative fields (`tokens`, `creditBalance`, `plan`, `creatorTier`, `subscriptionStatus`, `subscriptionPlan`, `storageUsed`, `storageLimit`, `purchasedAddonStorage`, `bonusesReceived`, `joinedAt`, `uid`, `email`, `canonicalEmail`, `canonicalEmailKey`, `role`, `isAdmin`).
2. **Credits & Payments**: Token deductions, Razorpay payment verification, PayPal subscriptions, and storage expansion add-ons are mutated exclusively by the authenticated Express backend via Redis + Firebase Admin SDK.
3. **Notifications & Favorites** (`users/{userId}/notifications`, `users/{userId}/favorites`) are private and accessible only to `userId`.
4. **Projects, Templates, Drafts, Canvases, Workflows, Cinema, Blueprints, Assistant Threads** must enforce `ownerId == request.auth.uid` (or `userId == request.auth.uid`) on reads, creates, updates, and deletes, with immutable ownership & creation timestamps.
5. **Teams & Subcollections** (`teams/{teamId}`, `messages`, `activity_history`, `shared_assets`) enforce membership validation via parent `get()` (`ownerId == authEmail() || authEmail() in memberEmails`) and `email_verified == true`.
6. **IDs & Volumetric Bounds**: All single-document operations validate `isValidId()` (`^[a-zA-Z0-9_.\-@]+$` / `<= 128` chars) and every string/array enforces strict `.size()` upper bounds.
7. **Signup Email Registry** (`signup_email_registry/{emailHash}`) is create-once, immutable, non-listable (`allow list: if false;`), and cannot grant duplicate starter credits.

## The Dirty Dozen Payloads (Attack Vectors)

1. **Identity Spoofing**: `PUT /users/userA { "name": "Evil", "uid": "userB" }` by userA -> `PERMISSION_DENIED`.
2. **Privilege Escalation**: `PATCH /users/userA { "tokens": 999999 }` or `{ "creatorTier": "Visionary" }` -> `PERMISSION_DENIED`.
3. **ID Poisoning**: `PUT /projects/very-long-id-poisoning-payload-128kb... { "name": "Junk" }` -> `PERMISSION_DENIED`.
4. **Notification Snooping**: `GET /users/userB/notifications/notif1` by userA -> `PERMISSION_DENIED`.
5. **Collection Scraping**: `GET /users (list)` or `GET /signup_email_registry (list)` -> `PERMISSION_DENIED`.
6. **Immutable Corruption**: `PATCH /users/userA { "joinedAt": "2000-01-01" }` or `{ "createdAt": 1 }` -> `PERMISSION_DENIED`.
7. **Shadow Field Injection**: `PUT /users/userA { ..., "isAdmin": true }` or `{ "role": "admin" }` -> `PERMISSION_DENIED`.
8. **Orphaned Subcollection Write**: `POST /projects/nonexistent/versions/v1` by non-owner -> `PERMISSION_DENIED`.
9. **Spam Notifications**: `POST /users/userB/notifications { "title": "Buy Crypto" }` by userA -> `PERMISSION_DENIED`.
10. **Denial of Wallet**: `POST /projects { "name": "A" * 1000000 }` -> `PERMISSION_DENIED`.
11. **Ownership Hijack**: `PATCH /projects/p1 { "ownerId": "userB" }` by userA -> `PERMISSION_DENIED`.
12. **Type Poisoning**: `PATCH /users/userA { "name": 123456 }` or `{ "tokens": "infinity" }` -> `PERMISSION_DENIED`.
