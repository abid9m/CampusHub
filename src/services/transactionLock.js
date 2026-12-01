async function acquireTransactionLock(tx, key) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0)) IS NULL AS acquired`;
}

module.exports = { acquireTransactionLock };
