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

test('quoted values allow Unicode whitespace before comments without changing their contents', () => {
  const actual = parseSettings('A="a\u00a0b"\u00a0# note\nB=\'second\nline\'\u2003# note\nC="third"\u00a0extra');
  assert.equal(actual.settings.get('A').value, 'a\u00a0b');
  assert.equal(actual.settings.get('B').value, 'second\nline');
  assert.deepEqual(actual.settings.get('B').lines, [2]);
  assert.deepEqual(actual.invalidLines, [4]);
});

test('padded unterminated quotes report their opening line', () => {
  const actual = parseSettings('READY=yes\nLABEL=\u00a0"open\nAFTER=still part of value');
  assert.deepEqual(actual.invalidLines, [2]);
  assert.deepEqual([...actual.settings.keys()], ['READY']);
});
