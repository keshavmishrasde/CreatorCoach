const AppError = require("../utils/AppError");
const demo = require("./demo");
const instagram = require("./instagram");
const youtube = require("./youtube");

// Har provider same functions deta hai, aage ka pipeline ko farak nahi padta data kahan se aaya.
function getProvider(connection) {
  const platform = connection.platform;

  if (connection.mode === "demo") {
    return {
      getStats: () => demo.getStats(platform),
      getComments: () => demo.getComments(platform),
      getTrends: () => demo.getTrends(platform),
    };
  }
  if (platform === "youtube") {
    return {
      getStats: () => youtube.getStats(connection),
      getComments: (opts) => youtube.getComments(connection, opts),
      // getTrends Step 7 mein
    };
  }
  if (platform === "instagram") {
    return {
      getStats: () => instagram.getStats(connection),
      getComments: (opts) => instagram.getComments(connection, opts),
    };
  }
  throw new AppError(
    `${platform} provider not available yet`,
    501,
    "NOT_IMPLEMENTED",
  );
}

module.exports = { getProvider };
