import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectSettings } from '../src/check.js';
import { validBounds } from '../src/bounds.js';
const rules = { types: new Map([['WORKERS', 'integer']]), ranges: new Map([['WORKERS', { min: 1, max: 8 }]]) };
test('worker bounds accept endpoints and distinguish range, type and empty failures', () => {
  for (const value of ['1', '8']) assert.equal(inspectSettings('WORKERS=', `WORKERS=${value}`, rules).findings.length, 0);
  for (const [value, code] of [['0', 'range'], ['9', 'range'], ['1.5', 'type'], ['', 'empty']]) assert.deepEqual(inspectSettings('WORKERS=', `WORKERS=${value}`, rules).findings.map(f => f.code), [code]);
  assert.equal(inspectSettings('WORKERS=', '', { ...rules, optional: ['WORKERS'] }).findings.length, 0);
});
test('invalid or impossible range policies fail before checking values', () => {
  for (const rule of [{}, [], null, { min: 2, max: 1 }, { min: 1.5 }, { max: Infinity }, { typo: 1 }]) assert.equal(validBounds(rule), false);
  assert.throws(() => inspectSettings('WORKERS=', '', { ...rules, types: new Map() }), e => e.exitCode === 2);
  assert.throws(() => inspectSettings('WORKERS=', '', { ...rules, allowed: new Map([['WORKERS', ['0']]]) }), e => e.exitCode === 2);
  assert.throws(() => inspectSettings('WORKERS=', '', { types: new Map([['WORKERS', 'port']]), ranges: new Map([['WORKERS', { max: 0 }]]) }), e => e.exitCode === 2);
});
