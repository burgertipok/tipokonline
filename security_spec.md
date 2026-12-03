# Security Specification

## 1. Data Invariants
1. A `PlayerProfile` document at `/players/{playerId}` can only be read, created, or updated by the verified authenticated user whose `request.auth.uid == playerId`, except verified admin (`request.auth.token.email == 'akakijvesnuskin@gmail.com' && request.auth.token.email_verified == true`) who may read profiles and adjust `coins` + `updatedAt`.
2. `uid` on `/players/{playerId}` and `/leaderboard/{playerId}` is immutable after creation and must strictly equal `playerId`.
3. `createdAt` is immutable and must equal `request.time` on creation; `updatedAt` must equal `request.time` on both create and update.
4. `InventoryItem` documents under `/players/{playerId}/items/{itemDocId}` belong strictly to the verified parent player (`ownerId == playerId == request.auth.uid`) and require an existing parent `/players/{playerId}` document.
5. `LeaderboardEntry` documents at `/leaderboard/{playerId}` contain zero PII (no email, phone, or credentials), are publicly readable for the global online leaderboard, and can only be written by the owner `playerId == request.auth.uid` (or verified admin updating only `coins` + `updatedAt`).
6. All string sizes, number bounds (`coins >= 0`, `casesOpened >= 0`, `price > 0`), enum values (`rarity`, `source`, `activeFrame`), and array bounds (`collectedItemIds.size() <= 64`) are enforced at the rule level.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/players/user1`.
2. Authenticated non-admin `userA` attempting to read `/players/userB`.
3. Authenticated `userA` attempting to create `/players/userA` with `uid: "userB"` (identity spoofing).
4. Authenticated `userA` attempting to inject an undeclared ghost field (`isAdmin: true`) into `/players/userA`.
5. Authenticated `userA` attempting to set negative `coins: -500` on `/players/userA`.
6. Authenticated `userA` attempting to forge `createdAt` with a client timestamp instead of `request.time`.
7. Authenticated `userA` attempting to mutate `uid` or `createdAt` during an update on `/players/userA`.
8. Authenticated `userA` attempting to create an item in `/players/userB/items/item1`.
9. Authenticated `userA` attempting to create an item with invalid rarity `"legendary"` in `/players/userA/items/item1`.
10. Authenticated `userA` attempting to create an item with a >256-char `image` string.
11. Authenticated non-admin `userA` attempting to overwrite `/leaderboard/userB`.
12. Unverified email user (`email_verified: false`, even with admin email string) attempting to update `/players/userB`.
