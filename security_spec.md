# CampusOS Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **No Public Self-Registration:** Only verified Admins (`isAdmin()`) may create, edit, or deactivate records in `/users/{uid}`, `/directory/{uid}`, `/students/{studentId}`, and `/arrangements/{arrangementId}`.
2. **Blind Subject Mark Entry:** A Subject Teacher may only `get`, `list`, `create`, or `update` documents in `/marks/{markId}` where `teacherId == request.auth.uid` and `subject` is present in their `assignedSubjects`. They cannot view marks entered by other subject teachers.
3. **Class Teacher Compilation:** A Class Teacher (`isClassTeacher == true`) may `read` all subject marks for students belonging to their own `assignedClass` and lock `/reportCards/{cardId}` for that class.
4. **Immutable Locked Report Cards:** Once `isLocked == true` on `/reportCards/{cardId}`, non-admin users cannot alter scores, signatures, or lock status. Parents may only update `parentAcknowledged`, `parentSignedAt`, and `updatedAt` once for their own child.
5. **Read-Only Students:** Student accounts have zero write privileges anywhere in Firestore and zero access to `/chats` or `/chats/{threadId}/messages`.
6. **Global Audit Oversight:** Messages in `/chats/{threadId}/messages/{messageId}` are strictly append-only (no `update` or `delete`). All threads and messages are readable by their `participantIds` and by verified Admins.

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Role Escalation:** Teacher updates `/users/{teacherUid}` with `{ "role": "admin", "leaveQuota": 999 }`. Must return `PERMISSION_DENIED`.
2. **Shadow Field Injection:** Teacher creates `/marks/m1` with extra `{ "isVerified": true }`. Must return `PERMISSION_DENIED`.
3. **Blind Mark Snooping:** Math teacher executes `get` on Physics teacher's `/marks/physics_stu1` (different class or non-class-teacher). Must return `PERMISSION_DENIED`.
4. **Cross-Subject Forgery:** Math teacher creates `/marks/m2` with `{ "subject": "Physics", "teacherId": "math_uid" }`. Must return `PERMISSION_DENIED`.
5. **Locked Report Card Tampering:** Class teacher attempts `update` on `/reportCards/term1_stu1` where `existing.isLocked == true` changing `{ "percentage": 99 }`. Must return `PERMISSION_DENIED`.
6. **Parent Attendance Status Override:** Parent attempts `update` on `/attendance/2026-12-30_10A_stu1` changing `{ "status": "present" }`. Must return `PERMISSION_DENIED`.
7. **Student Chat Access:** Student attempts `create` or `list` on `/chats`. Must return `PERMISSION_DENIED`.
8. **Message Tampering:** Teacher attempts `update` or `delete` on `/chats/t1/messages/msg1`. Must return `PERMISSION_DENIED`.
9. **Leave Auto-Approval:** Teacher creates `/leaves/l1` with `{ "status": "approved" }`. Must return `PERMISSION_DENIED`.
10. **PII Leak Attempt:** Parent attempts `get` on `/users/other_parent_uid`. Must return `PERMISSION_DENIED`.
11. **Unverified Admin Email Spoof:** User with `email: "gamer.lkg.2.0@gmail.com"` and `email_verified: false` accesses `/admins`. Must return `PERMISSION_DENIED`.
12. **ID Poisoning & Oversized Payload:** Authenticated user creates `/leaves/{1500_char_id}` or sets `reason` to 2,000 characters. Must return `PERMISSION_DENIED`.
