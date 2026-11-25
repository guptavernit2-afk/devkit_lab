import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSettings } from '../src/check.js';

test('Unicode whitespace before a quote is treated consistently across physical lines', () => {
  const actual = parseSettings('LABEL=\u00a0"a\nb"\nNOTE=\u2003\'c\nd\'\nAFTER=ok');
  assert.deepEqual(actual.invalidLines, []);
  assert.deepEqual([...actual.settings].map(([key, { value, lines }]) => [key, value, lines]), [
    ['LABEL', 'a\nb', [1]],
    ['NOTE', 'c\nd', [3]],
    ['AFTER', 'ok', [5]],
  ]);
});

test('padded unterminated quotes report their opening line', () => {
  const actual = parseSettings('READY=yes\nLABEL=\u00a0"open\nAFTER=still part of value');
  assert.deepEqual(actual.invalidLines, [2]);
  assert.deepEqual([...actual.settings.keys()], ['READY']);
});
