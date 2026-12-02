const AppError = require("../utils/AppError");
const Connection = require("../models/Connection");
const { getProvider } = require("../providers");
const cache = require("./cache");

const CACHE_TTL = 6 * 60 * 60;

function slotFor(date) {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const weekday = parts.find((part) => part.type === "weekday").value;
  const hour = Number(parts.find((part) => part.type === "hour").value);
  return { weekday, hour };
}

async function getBestTime(userId) {
  const connection =
    (await Connection.findOne({ user: userId, platform: "youtube" }).select(
      "+accessToken +refreshToken",
    )) ||
    (await Connection.findOne({ user: userId }).select(
      "+accessToken +refreshToken",
    ));
  if (!connection) {
    throw new AppError(
      "Connect a platform before calculating best posting time",
      400,
      "NO_CONNECTIONS",
    );
  }

  const key = `best-time:${String(userId)}:${connection._id}`;
  const cached = await cache.get(key);
  if (cached) return { ...cached, fromCache: true };

  const stats = await getProvider(connection).getStats();
  const videos = (stats.items || [])
    .map((item) => ({
      ...item,
      // Instagram mein views null ho sakte hain, tab likes+comments se kaam chalao
      views: Number(item.views || 0) || Number(item.likes || 0) + Number(item.comments || 0),
      publishedAt: new Date(item.publishedAt),
    }))
    .filter((item) => Number.isFinite(item.publishedAt.getTime()));

  const groups = new Map();
  for (const video of videos) {
    const { weekday, hour } = slotFor(video.publishedAt);
    const keyPart = `${weekday}:${hour}`;
    const group = groups.get(keyPart) || { weekday, hour, views: [], count: 0 };
    group.views.push(video.views);
    group.count += 1;
    groups.set(keyPart, group);
  }

  const recommendations = [...groups.values()]
    .map((group) => ({
      day: group.weekday,
      time: `${String(group.hour).padStart(2, "0")}:00 IST`,
      averageViews: Math.round(
        group.views.reduce((sum, views) => sum + views, 0) / group.count,
      ),
      sampleSize: group.count,
    }))
    .sort((a, b) => b.averageViews - a.averageViews)
    .slice(0, 3);

  const response = {
    platform: connection.platform,
    lowData: videos.length < 10,
    sampleSize: videos.length,
    warning:
      videos.length < 10
        ? "Low data: connect more videos for a more reliable recommendation."
        : null,
    recommendations,
    fromCache: false,
  };
  await cache.set(key, response, CACHE_TTL);
  return response;
}

module.exports = { getBestTime };
