const { generateJSON } = require("./ai");
const AppError = require("../utils/AppError");
const { google } = require("googleapis");
const { buildClient } = require("../providers/youtube");

/**
 * YouTube connection se last 10-15 video ka metadata fetch karo.
 * Returns: array of { title, description, tags[] }
 */
async function fetchVideoMetadata(conn) {
  const client = buildClient(conn);

  const yt = google.youtube({ version: "v3", auth: client });

  // Step 1: uploads playlist ID lao
  const ch = await yt.channels.list({
    part: ["contentDetails"],
    mine: true,
  });
  const uploads = ch.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploads)
    throw new AppError("No YouTube channel found", 404, "NO_CHANNEL");

  // Step 2: last 15 video IDs
  const pl = await yt.playlistItems.list({
    part: ["contentDetails"],
    playlistId: uploads,
    maxResults: 15,
  });
  const ids = (pl.data.items || []).map((i) => i.contentDetails.videoId);
  if (!ids.length) return [];

  // Step 3: title + description + tags fetch karo
  const vids = await yt.videos.list({
    part: ["snippet"],
    id: ids,
  });

  return (vids.data.items || []).map((v) => ({
    title: v.snippet.title || "",
    description: (v.snippet.description || "").slice(0, 300), // too long nahi bhejo
    tags: (v.snippet.tags || []).slice(0, 10),
  }));
}

/**
 * Videos ke metadata se Gemini ko niche detect karne bol.
 * Returns: { topics: string[], keywords: string[] }
 */
async function detectNiche(videoMetadata) {
  if (!videoMetadata.length)
    throw new AppError(
      "Not enough videos to detect niche",
      400,
      "NOT_ENOUGH_VIDEOS",
    );

  // Compact text banao — tokens bachao
  const videoList = videoMetadata
    .map(
      (v, i) =>
        `${i + 1}. Title: "${v.title}" | Tags: ${v.tags.join(", ") || "none"} | Desc: ${v.description}`,
    )
    .join("\n");

  const prompt = `
You are analyzing a YouTube creator's recent videos to identify their content niche.

Here are their last ${videoMetadata.length} videos:
${videoList}

Based ONLY on the above, respond with valid JSON in this exact shape:
{
  "topics": ["topic1", "topic2", "topic3"],
  "keywords": ["kw1", "kw2", "kw3", "kw4", "kw5"]
}

Rules:
- topics: 2 to 3 broad niche categories (e.g. "Personal Finance", "Tech Reviews")
- keywords: exactly 5 specific search terms that describe this channel's content
- Be specific to this creator's actual content, not generic
- JSON only, no explanation
`.trim();

  const result = await generateJSON(prompt);

  // Basic shape validate karo
  if (
    !Array.isArray(result.topics) ||
    !Array.isArray(result.keywords) ||
    result.topics.length < 1 ||
    result.keywords.length < 1
  ) {
    throw new AppError(
      "Niche detection returned unexpected format",
      502,
      "AI_PARSE_ERROR",
    );
  }

  return {
    topics: result.topics.slice(0, 3),
    keywords: result.keywords.slice(0, 5),
  };
}

module.exports = { fetchVideoMetadata, detectNiche };
