import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../constants/admin';
import { hasAdminAccess } from './adminAuthorization';

test('admin access requires a verified email for both bootstrap and admin records', () => {
  assert.equal(hasAdminAccess(BOOTSTRAPPED_ADMIN_EMAIL, false, false), false);
  assert.equal(hasAdminAccess('admin@example.test', false, true), false);
  assert.equal(hasAdminAccess(BOOTSTRAPPED_ADMIN_EMAIL, true, false), true);
  assert.equal(hasAdminAccess('admin@example.test', true, true), true);
  assert.equal(hasAdminAccess('learner@example.test', true, false), false);
});
