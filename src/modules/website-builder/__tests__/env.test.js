'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isProduction, volumePath } = require('../../../utils/env');

test('Railway senza NODE_ENV è trattato come produzione', () => {
  assert.equal(isProduction({}), false);
  assert.equal(isProduction({ NODE_ENV: 'production' }), true);
  assert.equal(isProduction({ RAILWAY_ENVIRONMENT_ID: 'x' }), true);
  assert.equal(isProduction({ RAILWAY_ENVIRONMENT: 'production' }), true);
});

test('il volume Railway è usato solo se collegato', () => {
  assert.equal(volumePath({}), '');
  assert.equal(volumePath({ RAILWAY_VOLUME_MOUNT_PATH: '/data' }), '/data');
});
