const CacheEntry = require("../models/CacheEntry");

/**
 * Cache se value lo.
 * @param {string} key
 * @returns {Promise<any|null>} value ya null if miss/expired
 */
async function get(key) {
  const entry = await CacheEntry.findOne({
    key,
    expiresAt: { $gt: new Date() },
  });
  return entry ? entry.value : null;
}

/**
 * Cache mein value rakh do.
 * @param {string} key
 * @param {any} value
 * @param {number} ttlSeconds
 */
async function set(key, value, ttlSeconds) {
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
  await CacheEntry.findOneAndUpdate(
    { key },
    { value, expiresAt },
    { upsert: true },
  );
}

module.exports = { get, set };
