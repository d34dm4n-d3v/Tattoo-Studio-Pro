/**
 * Security Rules Verification Suite (Dirty Dozen Adversarial Payloads)
 * Intended for execution against Firebase Local Emulator Suite (@firebase/rules-unit-testing).
 */
export const DIRTY_DOZEN_CASES = [
  { name: 'Cross-User Account Read', path: '/users/other_uid', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-User PII Read', path: '/users/other_uid/private/info', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified Email Gallery Write', path: '/users/user_1/gallery/art_1', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow Field Injection (isAdmin)', path: '/users/user_1', expected: 'PERMISSION_DENIED' },
  { name: 'Free Quota Bypass on Create', path: '/users/user_1', expected: 'PERMISSION_DENIED' },
  { name: 'Free Quota Rollback on Update', path: '/users/user_1', expected: 'PERMISSION_DENIED' },
  { name: 'Arbitrary Credit Inflation (+100)', path: '/users/user_1', expected: 'PERMISSION_DENIED' },
  { name: 'Gallery Owner Spoofing', path: '/users/user_1/gallery/art_1', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized Document ID Poisoning', path: '/users/user_1/gallery/' + 'x'.repeat(250), expected: 'PERMISSION_DENIED' },
  { name: 'Invalid Tattoo Category Enum', path: '/users/user_1/gallery/art_1', expected: 'PERMISSION_DENIED' },
  { name: 'Immutable Ledger Update/Delete', path: '/users/user_1/transactions/tx_1', expected: 'PERMISSION_DENIED' },
  { name: 'Client Timestamp Spoofing', path: '/users/user_1/gallery/art_1', expected: 'PERMISSION_DENIED' },
];
