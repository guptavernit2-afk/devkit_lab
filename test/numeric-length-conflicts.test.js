import test from 'node:test';
import assert from 'node:assert/strict';
import { policyFixture } from './helpers/policy-fixture.js';

test('integer and port intervals must allow at least one valid decimal length', t => {
  const run = (type, range, length, actual = '') => policyFixture(t, 'N=', actual, {
    optional: ['N'],
    types: { N: type },
    ranges: range ? { N: range } : undefined,
    lengths: { N: length },
  });
  for (const [type, range, length] of [
    ['port', { min: 3000, max: 3999 }, { max: 3 }],
    ['port', undefined, { min: 6 }],
    ['integer', undefined, { min: 18 }],
    ['integer', { min: -99, max: -10 }, { max: 2 }],
    ['integer', { min: 0, max: 0 }, { min: 2 }],
  ]) {
    assert.throws(run(type, range, length), error => error.exitCode === 2 && /text-length bounds/.test(error.message));
  }
  for (const [type, range, length, value] of [
    ['integer', { min: -100, max: -9 }, { min: 3, max: 3 }, '-10'],
    ['integer', { min: -9, max: 12 }, { max: 1 }, '0'],
    ['integer', undefined, { min: 17 }, '-9007199254740991'],
    ['port', { min: 9999, max: 10000 }, { min: 5 }, '10000'],
  ]) {
    assert.equal(run(type, range, length, 'N=' + value)().exitCode, 0);
  }
});
