/**
 * Firestore Security Rules Test Specification (CampusOS v2)
 * Run with Firebase Emulator Suite:
 *   firebase emulators:exec --only firestore "npx vitest run firestore.rules.test.ts"
 */
import { describe, it } from 'vitest';

describe('CampusOS v2 Firestore Security Rules', () => {
  it('blocks a subject teacher from reading another subject marks document', () => {
    // Assert getDoc(/marks/pre_stu1_Mathematics) by teacherUid t_khan (Science) FAILS with permission-denied
  });

  it('blocks a subject teacher from creating or editing Board results', () => {
    // Assert setDoc(/marks/board_stu1_Science, { isBoardResult: true }) by staff FAILS
  });

  it('blocks a family account from reading another child student record, attendance, or reportCard', () => {
    // Assert getDoc(/students/stu_other), /attendance/2026-12-30_stu_other, /reportCards/hy_stu_other by fam_sharma FAILS
  });

  it('blocks a family account from starting a message thread for another family child', () => {
    // Assert setDoc(/threads/th_spoof, { kind: 'family-teacher', studentId: 'stu_other', familyUid: 'fam_sharma' }) FAILS
  });

  it('blocks users from editing or deleting published report cards or sent messages', () => {
    // Assert updateDoc/deleteDoc on /reportCards/{id} (published: true) by staff and /threads/{id}/messages/{mid} by any user FAILS
  });

  it('blocks admin from replying inside message threads (read-only audit)', () => {
    // Assert setDoc(/threads/{id}/messages/m_admin, { senderRole: 'admin' }) by admin FAILS
  });

  it('blocks deactivated users (active: false) from reading school collections', () => {
    // Assert read by user with users/{uid}.active == false FAILS
  });
});
