const AppError = require("../utils/AppError");
const data = require("./demoData");

function pick(platform) {
  const d = data[platform];
  if (!d)
    throw new AppError(`No demo data for ${platform}`, 400, "NO_DEMO_DATA");
  return d;
}

// Common shapes: comment { text, author, likes, platform }
//                trend   { topic, why, source, platform } + demo flag
module.exports = {
  async getComments(platform) {
    return pick(platform).comments.map((c) => ({ ...c, platform }));
  },
  async getTrends(platform) {
    return pick(platform).trends.map((t) => ({ ...t, platform, demo: true }));
  },
  async getStats(platform) {
    return { ...pick(platform).stats, platform, demo: true };
  },
};
