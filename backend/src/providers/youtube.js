const { google } = require("googleapis");
const env = require("../config/env");
const AppError = require("../utils/AppError");
const Connection = require("../models/Connection");
const { encrypt, decrypt } = require("../utils/crypto");

const reauth = () =>
  new AppError(
    "YouTube connection expired. Please reconnect.",
    403,
    "YOUTUBE_REAUTH",
  );

// Saved (encrypted) tokens se ready-to-use Google client banata hai
function buildClient(conn) {
  if (conn.status === "expired" || (!conn.accessToken && !conn.refreshToken)) {
    throw reauth();
  }
  const client = new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.YOUTUBE_REDIRECT_URI,
  );
  client.setCredentials({
    access_token: conn.accessToken ? decrypt(conn.accessToken) : undefined,
    refresh_token: conn.refreshToken ? decrypt(conn.refreshToken) : undefined,
    expiry_date: conn.expiresAt ? conn.expiresAt.getTime() : undefined,
  });
  // Token expire hone par googleapis khud refresh karta hai. Naya token yahan save hota hai.
  client.on("tokens", (t) => {
    const set = {};
    if (t.access_token) set.accessToken = encrypt(t.access_token);
    if (t.expiry_date) set.expiresAt = new Date(t.expiry_date);
    if (t.refresh_token) set.refreshToken = encrypt(t.refresh_token);
    Connection.updateOne({ _id: conn._id }, { $set: set }).catch((e) =>
      console.error("Token save failed:", e.message),
    );
  });
  return client;
}

// Google ke errors ko saaf AppError mein badalta hai
async function handleError(err, conn) {
  if (err instanceof AppError) throw err;
  const reason = err.response?.data?.error?.errors?.[0]?.reason;
  if (reason === "commentsDisabled")
    throw new AppError(
      "Comments are turned off for this video",
      400,
      "COMMENTS_DISABLED",
    );
  if (reason === "videoNotFound")
    throw new AppError("Video not found", 404, "VIDEO_NOT_FOUND");
  if (reason === "quotaExceeded" || reason === "dailyLimitExceeded")
    throw new AppError(
      "YouTube quota reached for today. Try again tomorrow.",
      429,
      "YT_QUOTA",
    );
  if (reason === "accessNotConfigured")
    throw new AppError(
      "YouTube Data API is not enabled in the Google Cloud project",
      503,
      "YT_API_DISABLED",
    );
  if (String(err.message).includes("invalid_grant") || err.status === 401) {
    await Connection.updateOne(
      { _id: conn._id },
      { $set: { status: "expired" } },
    );
    throw reauth();
  }
  throw err; // unexpected, central errorHandler 500 dega
}

const num = (v) => Number(v || 0);
const sum = (arr, key) => arr.reduce((t, x) => t + x[key], 0);

async function getStats(conn) {
  try {
    const yt = google.youtube({ version: "v3", auth: buildClient(conn) });

    const ch = await yt.channels.list({
      part: ["snippet", "statistics", "contentDetails"],
      mine: true,
    });
    const channel = ch.data.items?.[0];
    if (!channel)
      throw new AppError(
        "No YouTube channel found on this Google account",
        404,
        "NO_CHANNEL",
      );

    // Channel ki saari uploads ek "uploads" playlist mein hoti hain
    const uploads = channel.contentDetails.relatedPlaylists.uploads;
    const pl = await yt.playlistItems.list({
      part: ["contentDetails"],
      playlistId: uploads,
      maxResults: 25,
    });
    const ids = (pl.data.items || []).map((i) => i.contentDetails.videoId);

    let items = [];
    if (ids.length) {
      const vids = await yt.videos.list({
        part: ["snippet", "statistics"],
        id: ids,
      });
      items = (vids.data.items || []).map((v) => ({
        id: v.id,
        title: v.snippet.title,
        publishedAt: v.snippet.publishedAt,
        thumbnail: v.snippet.thumbnails?.medium?.url || null,
        views: num(v.statistics.viewCount),
        likes: num(v.statistics.likeCount),
        comments: num(v.statistics.commentCount),
      }));
    }

    const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const recent = items.filter(
      (i) => new Date(i.publishedAt).getTime() >= since,
    );

    return {
      platform: "youtube",
      channel: {
        id: channel.id,
        name: channel.snippet.title,
        thumbnail: channel.snippet.thumbnails?.default?.url || null,
      },
      // Subscriber count hide kiya ho toh null
      followers: channel.statistics.hiddenSubscriberCount
        ? null
        : num(channel.statistics.subscriberCount),
      views: num(channel.statistics.viewCount), // all-time
      likes: sum(items, "likes"), // last 25 videos ke likes
      // "This month" ka approx: pichle 30 din mein publish hue videos ka total
      recent: {
        days: 30,
        videos: recent.length,
        views: sum(recent, "views"),
        likes: sum(recent, "likes"),
      },
      items,
    };
  } catch (err) {
    await handleError(err, conn);
  }
}

async function getComments(conn, { videoId }) {
  try {
    const yt = google.youtube({ version: "v3", auth: buildClient(conn) });
    const res = await yt.commentThreads.list({
      part: ["snippet"],
      videoId,
      maxResults: 100,
      order: "relevance",
      textFormat: "plainText",
    });
    // Common shape: { text, author, likes, platform }
    return (res.data.items || []).map((i) => {
      const s = i.snippet.topLevelComment.snippet;
      return {
        text: s.textDisplay,
        author: s.authorDisplayName,
        likes: num(s.likeCount),
        platform: "youtube",
      };
    });
  } catch (err) {
    await handleError(err, conn);
  }
}

module.exports = { getStats, getComments, buildClient };
