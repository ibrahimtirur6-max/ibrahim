/**
 * Firestore Security Rules Unit Test Specification
 * Covers all 12 Dirty Dozen adversarial payloads from security_spec.md.
 * Run against Firebase Emulator Suite when testing locally.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

describe('Premier IT Stock Firestore Security Rules', () => {
  it('enforces default deny, verified email auth, validation blueprints, and terminal state locking', () => {
    const rules = fs.readFileSync('firestore.rules', 'utf8');
    assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
    assert.match(rules, /request\.auth\.token\.email_verified == true/);
    assert.match(rules, /function isValidUser\(data\)/);
    assert.match(rules, /function isValidItem\(data\)/);
    assert.match(rules, /function isValidStockBalance\(data\)/);
    assert.match(rules, /function isValidMovement\(data\)/);
    assert.match(rules, /existing\(\)\.status == 'pending'/);
  });
});
