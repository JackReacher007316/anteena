'use strict';
const assert = require('node:assert/strict');
const { parse } = require('../dashboard/touchstone.js');

const db = parse(`# GHz S DB R 50
! Frequency S11
2.40 -10 0
2.45 -20 0
2.50 -12 0`, 'patch.s1p');
assert.deepEqual(db.f, [2.4, 2.45, 2.5]);
assert.deepEqual(db.s11, [-10, -20, -12]);

const ma = parse(`# MHz S MA R 50
2400 0.5 0
2450 0.1 90
2500 0.25 180`, 'patch.s1p');
assert.ok(Math.abs(ma.f[1] - 2.45) < 1e-12);
assert.ok(Math.abs(ma.s11[1] - -20) < 1e-12);

const ri = parse(`# GHZ S RI R 50
2.4 1 0 0 0 0 0 0 0
2.45 0.1 0 0 0 0 0 0 0
2.5 0.5 0 0 0 0 0 0 0`, 'array.s2p');
assert.equal(ri.s11.length, 3);
assert.ok(Math.abs(ri.s11[1] - -20) < 1e-12);

const touchstone2 = parse(`# GHz S DB R 50
[Version] 2.0
[Number of Ports] 1
[Reference]
50
[Network Data]
2.4 -12 0
2.45 -18 0
2.5 -11 0
[End]`, 'patch.s1p');
assert.deepEqual(touchstone2.s11, [-12, -18, -11]);
assert.equal(parse('# GHz S DB\n2.4 -10 0\n2.5 -12 0', 'patch.s1p'), null);
assert.equal(parse('# GHz S DB\n2.4 -10 0', 'patch.csv'), null);
console.log('Touchstone S-parameter parsing tests passed.');
