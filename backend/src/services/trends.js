const { google } = require("googleapis");
const crypto = require("crypto");
const { generateJSON } = require("./ai");
const cache = require("./cache");
const Connection = require("../models/Connection");

const YT_TRENDS_TTL = 6 * 60 * 60; // 6 hours — search.list quota bachana hai
const IG_TRENDS_TTL = 3 * 60 * 60; // 3 hours

function hashStr(s) {
  return crypto.createHash("md5").update(s).digest("hex").slice(0, 8);
}

const { buildClient: buildYTClient } = require("../providers/youtube");

// Jab API fail ho ya platform ka demo data na ho — yeh use hota hai
const FALLBACK_TRENDS = {
  youtube: [
    {
      topic: "AI tools for creators",
      why: "High engagement on AI productivity videos this week",
      source: "Fallback data",
      platform: "youtube",
      demo: true,
    },
    {
      topic: "Short-form vs long-form debate",
      why: "Ongoing creator community discussion",
      source: "Fallback data",
      platform: "youtube",
      demo: true,
    },
  ],
  instagram: [
    {
      topic: "Behind the scenes content",
      why: "Authentic content gets higher saves and shares",
      source: "Fallback data",
      platform: "instagram",
      demo: true,
    },
    {
      topic: "Creator monetization tips",
      why: "Creator economy content is trending",
      source: "Fallback data",
      platform: "instagram",
      demo: true,
    },
  ],
};

// YouTube real trends — mostPopular (1 unit) + niche keyword search (100 units)
async function getYoutubeTrends(conn, niche) {
  const keywords = niche?.keywords || [];
  const cacheKey = `trends:yt:${conn._id}:${hashStr(keywords.join(","))}`;

  const cached = await cache.get(cacheKey);
  if (cached) return cached;

  const yt = google.youtube({ version: "v3", auth: buildYTClient(conn) });
  const trends = [];

  // 1. mostPopular chart — sirf 1 quota unit, hamesha try karo
  try {
    const res = await yt.videos.list({
      part: ["snippet", "statistics"],
      chart: "mostPopular",
      regionCode: "IN",
      maxResults: 5,
    });
    for (const v of res.data.items || []) {
      trends.push({
        topic: v.snippet.title,
        why: `${Number(v.statistics?.viewCount || 0).toLocaleString()} views on trending video`,
        source: "YouTube mostPopular chart",
        platform: "youtube",
        demo: false,
      });
    }
  } catch (e) {
    console.warn("YT mostPopular failed:", e.message);
  }

  // 2. Niche keyword search — 100 quota units! Sirf tab karo jab niche keywords hain
  if (keywords.length > 0) {
    const query = keywords.slice(0, 2).join(" ");
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    try {
      const res = await yt.search.list({
        part: ["snippet"],
        q: query,
        type: ["video"],
        order: "viewCount",
        publishedAfter: since,
        maxResults: 5,
        regionCode: "IN",
      });
      for (const item of res.data.items || []) {
        trends.push({
          topic: item.snippet.title,
          why: `Popular recent video on "${query}" in the last 7 days`,
          source: "YouTube search (niche keywords)",
          platform: "youtube",
          demo: false,
        });
      }
    } catch (e) {
      console.warn("YT search.list failed:", e.message);
    }
  }

  const result = trends.length ? trends : FALLBACK_TRENDS.youtube;
  await cache.set(cacheKey, result, YT_TRENDS_TTL);
  return result;
}

// Instagram trends — Gemini se AI-estimated, labeled clearly
async function getInstagramTrends(niche) {
  const keywords = niche?.keywords || [];
  const topics = niche?.topics || [];
  const all = [...topics, ...keywords];

  if (!all.length) return FALLBACK_TRENDS.instagram;

  const cacheKey = `trends:ig:${hashStr(all.join(","))}`;
  const cached = await cache.get(cacheKey);
  if (cached) return cached;

  const nicheText = all.join(", ");

  const prompt = `
You are a social media analyst. Identify 3-4 trending topics on Instagram RIGHT NOW for a creator in this niche: "${nicheText}".

Respond ONLY with valid JSON:
{
  "trends": [
    { "topic": "...", "why": "..." }
  ]
}

Rules:
- Topics must be specific and relevant to the creator's niche
- "why" must explain why it is trending now
- JSON only, no markdown, no extra text
`.trim();

  try {
    const result = await generateJSON(prompt);
    const trends = (result.trends || []).map((t) => ({
      topic: t.topic,
      why: t.why,
      source: "AI-estimated Instagram trends",
      platform: "instagram",
      demo: false,
      aiEstimated: true, // Frontend isse "AI estimated" badge dikhayega
    }));

    if (trends.length) {
      await cache.set(cacheKey, trends, IG_TRENDS_TTL);
      return trends;
    }
  } catch (e) {
    console.warn("Instagram Gemini trends failed:", e.message);
  }

  return FALLBACK_TRENDS.instagram;
}

// X aur LinkedIn ke liye demoData se, baaki ke liye FALLBACK_TRENDS
function getDemoTrends(platform) {
  if (FALLBACK_TRENDS[platform]) return FALLBACK_TRENDS[platform];
  try {
    const demoData = require("../providers/demoData");
    return (demoData[platform]?.trends || []).map((t) => ({
      ...t,
      platform,
      demo: true,
    }));
  } catch {
    return [];
  }
}

/**
 * Analyze service aur insights route dono yahi call karte hain.
 * Requested platforms ke trends fetch karo — real, demo, ya fallback.
 * @param {string} userId
 * @param {string[]} platforms
 * @param {object} niche - user.niche
 * @returns {Promise<Record<string, { status, trends[] }>>}
 */
async function fetchTrends(userId, platforms, niche) {
  const result = {};

  for (const platform of platforms) {
    try {
      const conn = await Connection.findOne({ user: userId, platform }).select(
        "+accessToken +refreshToken",
      );

      if (!conn) {
        result[platform] = { status: "not_connected", trends: [] };
        continue;
      }

      if (conn.mode === "demo") {
        result[platform] = {
          status: "demo",
          trends: getDemoTrends(platform),
        };
        continue;
      }

      // Real mode
      if (platform === "youtube") {
        result[platform] = {
          status: "real",
          trends: await getYoutubeTrends(conn, niche),
        };
      } else if (platform === "instagram") {
        result[platform] = {
          status: "real",
          trends: await getInstagramTrends(niche),
        };
      } else {
        // X, LinkedIn real mode nahi hai abhi — demo fallback
        result[platform] = {
          status: "demo",
          trends: getDemoTrends(platform),
        };
      }
    } catch (e) {
      console.warn(`Trends fetch failed for ${platform}:`, e.message);
      result[platform] = {
        status: "error",
        trends: getDemoTrends(platform),
      };
    }
  }

  return result;
}

module.exports = {
  getYoutubeTrends,
  getInstagramTrends,
  getDemoTrends,
  fetchTrends,
};
