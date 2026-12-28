# StoryVerse Firestore Security Specification

## 1. Data Invariants
1. Every document lives strictly under `/users/{userId}` and can only be read, listed, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` AND `request.auth.token.email_verified == true`.
2. Every subcollection document (`private`, `stories`, `drafts`, `vocab`, `records`) verifies that the parent anchor document `/users/{userId}` exists and belongs to `request.auth.uid` (Master Gate).
3. Every single-document ID (`userId`, `docId`, `storyId`, `draftId`, `wordId`, `recordId`) matches `^[a-zA-Z0-9_\-]+$` with length `1..128`.
4. `ownerId`, document ID mirror fields (`storyId`, `draftId`, `wordId`, `recordId`), and `createdAt` are immutable on update.
5. `createdAt` on create and `updatedAt` on create/update must equal server `request.time`.
6. Every document write enforces strict `hasAll` / `hasOnly` key allowlists on create and `affectedKeys().hasOnly(...)` on update.
7. All strings and bounded arrays enforce `.size()` limits to prevent document exhaustion and billing abuse.
8. Completed stories lock their `status` field against silent regression while still permitting owner deletion or export.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Cross-user story read**: User B attempts `get /users/userA/stories/story-1`. Expected: `PERMISSION_DENIED`.
2. **Cross-user story write**: User B attempts `create /users/userA/stories/story-evil` with `ownerId: "userA"`. Expected: `PERMISSION_DENIED`.
3. **Unverified email write**: User A (`email_verified: false`) attempts `create /users/userA`. Expected: `PERMISSION_DENIED`.
4. **Shadow/ghost field injection**: User A attempts `create /users/userA/drafts/draft-1` containing extra key `isAdmin: true`. Expected: `PERMISSION_DENIED`.
5. **Owner spoofing on create**: User A attempts `create /users/userA/vocab/word-1` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
6. **Owner reassignment on update**: User A attempts `update /users/userA/stories/story-1` changing `ownerId` to `"userB"`. Expected: `PERMISSION_DENIED`.
7. **Forged client timestamp**: User A attempts `create /users/userA` with `createdAt` set to a past client date instead of `request.time`. Expected: `PERMISSION_DENIED`.
8. **ID poisoning**: User A attempts `create /users/userA/stories/<200-char-invalid-id!@#>` . Expected: `PERMISSION_DENIED`.
9. **Value poisoning**: User A attempts `update /users/userA/private/profile` setting `xp: -500` or `name: <5000-char string>`. Expected: `PERMISSION_DENIED`.
10. **PII cross-user leak**: User B attempts `get /users/userA/private/profile` (contains email). Expected: `PERMISSION_DENIED`.
11. **Orphan subcollection write**: User A attempts `create /users/userA/stories/story-1` before `/users/userA` anchor exists. Expected: `PERMISSION_DENIED`.
12. **Unscoped collection-group / list attempt**: User B attempts `list /users/userA/records`. Expected: `PERMISSION_DENIED`.
