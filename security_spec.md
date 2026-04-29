# Security Specification for Nam Emoun Maintenance Tracker

## Data Invariants
- A maintenance record must belong to a valid authenticated user.
- The `userId` field must match the creator's UID.
- `startDate` must be provided.
- `status` must be one of: 'In Progress', 'Completed', 'Cancelled'.
- `taskType` must be one of: 'Repair', 'Replacement', 'Painting', 'Other'.

## The "Dirty Dozen" Payloads
1. **Identity Theft**: Creating a record with a different `userId`.
2. **Missing Auth**: Creating a record without being signed in.
3. **Invalid Status**: Setting status to 'InvalidStatus'.
4. **Invalid Task Type**: Setting task type to 'Explosion'.
5. **ID Poisoning**: Using an excessively long ID for a record.
6. **Shadow Fields**: Adding a field `isAdmin: true` to the record.
7. **Future Tampering**: Setting `createdAt` to a future date instead of `request.time`.
8. **Owner Change**: Updating a record to change the `userId`.
9. **Unauthenticated Read**: Attempting to list records while signed out.
10. **Cross-User Read**: Attempting to read another user's records (if restricted, though here we might allow shared visibility at the dam level, but let's stick to owner-based for now or Dam-wide if it's a team app. The prompt implies a dam tracker, so it might be a shared workspace. I'll implement shared read but owner write).
11. **Excessive Data**: Sending a 1MB string in the `location` field.
12. **Status Bypass**: Changing the status of a 'Completed' record to 'In Progress' if we want to lock it (optional, but good for integrity).

## Test Runner (Conceptual)
Tests will verify that these payloads are rejected by the rules.
