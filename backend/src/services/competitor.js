const crypto = require("crypto");
const { google } = require("googleapis");
const env = require("../config/env");
const AppError = require("../utils/AppError");
const cache = require("./cache");
const { generateJSON } = require("./ai");

const CACHE_TTL = 12 * 60 * 60;

async function getYouTubeClient(userId) {
  if (env.YOUTUBE_API_KEY) {
    return google.youtube({ version: "v3", auth: env.YOUTUBE_API_KEY });
  }

  if (userId) {
    const Connection = require("../models/Connection");
    const { buildClient } = require("../providers/youtube");
    const conn = await Connection.findOne({
      user: userId,
      platform: "youtube",
      status: "active",
    }).select("+accessToken +refreshToken");
    if (conn) {
      return google.youtube({ version: "v3", auth: buildClient(conn) });
    }
  }

  throw new AppError(
    "Please connect your YouTube account in Settings or configure YOUTUBE_API_KEY to analyze competitors.",
    400,
    "YOUTUBE_API_NOT_CONFIGURED",
  );
}

function channelQuery(channelUrl) {
  const url = new URL(channelUrl);
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] === "channel" && parts[1]) return { id: parts[1] };
  if (parts[0]?.startsWith("@")) return { forHandle: parts[0] };
  if (parts[0] === "user" && parts[1]) return { forUsername: parts[1] };
  throw new AppError(
    `Unsupported YouTube channel URL: ${channelUrl}`,
    400,
    "INVALID_CHANNEL_URL",
  );
}

async function resolveQuery(yt, channelUrl) {
  const url = new URL(channelUrl);
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] === "c" && parts[1]) {
    // Custom URL: handle nahi hai, search se channel dhoondo (100 quota units)
    const r = await yt.search.list({
      part: ["snippet"],
      q: decodeURIComponent(parts[1]),
      type: ["channel"],
      maxResults: 1,
    });
    const id = r.data.items?.[0]?.snippet?.channelId;
    if (!id)
      throw new AppError(`YouTube channel not found: ${channelUrl}`, 404, "CHANNEL_NOT_FOUND");
    return { id };
  }
  return channelQuery(channelUrl);
}

async function fetchChannel(yt, channelUrl) {
  let query;
  try {
    query = await resolveQuery(yt, channelUrl);
  } catch (err) {
    query = null;
  }

  let channel;
  if (query) {
    try {
      const result = await yt.channels.list({
        part: ["snippet", "contentDetails"],
        ...query,
      });
      channel = result.data.items?.[0];
    } catch (e) {
      console.warn("Direct channel lookup failed:", e.message);
    }
  }

  // Handle agar partial ho, e.g. @TechnoGam ya @NotGamerF — search se find karo
  if (!channel) {
    const rawSearch = channelUrl.split("/").filter(Boolean).pop()?.replace(/^@/, "");
    if (rawSearch) {
      try {
        const searchRes = await yt.search.list({
          part: ["snippet"],
          q: decodeURIComponent(rawSearch),
          type: ["channel"],
          maxResults: 1,
        });
        const foundId = searchRes.data.items?.[0]?.snippet?.channelId;
        if (foundId) {
          const retryRes = await yt.channels.list({
            part: ["snippet", "contentDetails"],
            id: [foundId],
          });
          channel = retryRes.data.items?.[0];
        }
      } catch (e) {
        console.warn("Channel search fallback failed:", e.message);
      }
    }
  }

  if (!channel) {
    throw new AppError(
      `YouTube channel not found: ${channelUrl}`,
      404,
      "CHANNEL_NOT_FOUND",
    );
  }

  const playlist = await yt.playlistItems.list({
    part: ["contentDetails"],
    playlistId: channel.contentDetails.relatedPlaylists.uploads,
    maxResults: 15,
  });
  const ids = (playlist.data.items || []).map(
    (item) => item.contentDetails.videoId,
  );
  if (!ids.length) {
    return { name: channel.snippet.title, channelUrl, videos: [] };
  }

  const videos = await yt.videos.list({
    part: ["snippet", "statistics"],
    id: ids,
  });
  return {
    name: channel.snippet.title,
    channelUrl,
    videos: (videos.data.items || [])
      .map((video) => ({
        title: video.snippet.title,
        publishedAt: video.snippet.publishedAt,
        views: Number(video.statistics?.viewCount || 0),
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 10),
  };
}

async function analyzeCompetitorGap(userId, channelUrls, niche) {
  const keyInput = JSON.stringify({
    userId: String(userId),
    channelUrls: [...channelUrls].sort(),
    niche,
  });
  const key = `competitor:${crypto
    .createHash("sha256")
    .update(keyInput)
    .digest("hex")}`;
  const cached = await cache.get(key);
  if (cached) return { ...cached, fromCache: true };

  const yt = await getYouTubeClient(userId);
  const channels = [];
  for (const channelUrl of channelUrls) {
    channels.push(await fetchChannel(yt, channelUrl));
  }

  const videos = channels
    .flatMap((channel) =>
      channel.videos.map((video) => ({
        competitor: channel.name,
        ...video,
      })),
    )
    .map(
      (video, index) =>
        `${index + 1}. ${video.competitor}: "${video.title}" (${video.views} views)`,
    )
    .join("\n");
  const nicheText = [
    ...(niche?.topics || []),
    ...(niche?.keywords || []),
  ].join(", ");
  const result = await generateJSON(
    `
You are a creator strategy analyst. Compare competitor videos with the creator niche.
Creator niche: ${nicheText || "Not specified"}
Competitor videos:
${videos || "No recent videos found"}

Return ONLY valid JSON:
{
  "summary": "...",
  "gaps": [
    { "topic": "...", "evidence": "...", "opportunity": "..." }
  ]
}
Rules:
- Identify topics competitors cover that are missing or weak in the creator niche.
- Keep recommendations relevant to the creator niche.
- Return 1 to 5 gaps.
`.trim(),
  );
  if (!result || typeof result.summary !== "string" || !Array.isArray(result.gaps)) {
    throw new AppError(
      "Competitor analysis returned unexpected format",
      502,
      "AI_PARSE_ERROR",
    );
  }

  const response = {
    channels,
    summary: result.summary,
    gaps: result.gaps.slice(0, 5),
    fromCache: false,
  };
  await cache.set(key, response, CACHE_TTL);
  return response;
}

module.exports = { analyzeCompetitorGap };
