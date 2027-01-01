import assert from 'node:assert/strict';
import test from 'node:test';
import { cubicBezierProgress, parseMotionTime } from './motion';

test('parses CSS motion times expressed in milliseconds and seconds', () => {
  assert.equal(parseMotionTime('560ms'), 560);
  assert.equal(parseMotionTime('1.3s'), 1300);
  assert.equal(parseMotionTime('invalid'), null);
});

test('cubic-bezier easing is bounded, monotonic, and preserves endpoints', () => {
  const easing = (progress: number) => cubicBezierProgress(progress, 0.22, 1, 0.36, 1);
  assert.equal(easing(0), 0);
  assert.equal(easing(1), 1);
  assert.equal(easing(-1), 0);
  assert.equal(easing(2), 1);
  assert.ok(easing(0.7) > easing(0.4));
  assert.ok(easing(0.4) > 0.4);
});

test('rejects invalid bezier control points instead of hiding configuration errors', () => {
  assert.throws(
    () => cubicBezierProgress(0.5, 1.1, 0, 0.5, 1),
    /x control points between 0 and 1/
  );
});
