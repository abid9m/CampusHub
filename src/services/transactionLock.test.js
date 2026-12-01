const assert = require('node:assert/strict');
const test = require('node:test');
const { acquireTransactionLock } = require('./transactionLock');

test('advisory lock query returns a Prisma-readable boolean', async () => {
  let query;
  let values;
  const tx = {
    async $queryRaw(strings, ...parameters) {
      query = strings.join('?');
      values = parameters;
      return [{ acquired: true }];
    },
  };

  await acquireTransactionLock(tx, 'venue:baust campus');

  assert.match(query, /pg_advisory_xact_lock\(hashtextextended\(\?, 0\)\) IS NULL AS acquired/i);
  assert.deepEqual(values, ['venue:baust campus']);
});
