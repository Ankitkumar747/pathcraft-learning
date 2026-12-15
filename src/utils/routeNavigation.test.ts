import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isRouteWithinPath, resolveSafeReturnRoute } from './routeNavigation';

test('unsafe and non-string return routes use the fallback', () => {
  const fallback = '/dashboard';
  for (const value of [null, undefined, 'https://example.test', '//example.test', '/\\example.test']) {
    assert.equal(resolveSafeReturnRoute(value, fallback), fallback);
  }
});

test('safe internal return routes retain query and hash state', () => {
  const route = '/dashboard?view=roadmaps#recent';
  assert.equal(resolveSafeReturnRoute(route, '/login'), route);
});

test('route path checks honor segment boundaries and ignore query or hash', () => {
  assert.equal(isRouteWithinPath('/admin/users?tab=active', '/admin'), true);
  assert.equal(isRouteWithinPath('/admin#overview', '/admin'), true);
  assert.equal(isRouteWithinPath('/administrator', '/admin'), false);
  assert.equal(isRouteWithinPath('/profile', '/admin'), false);
});
