const AppError = require("../utils/AppError");
const Connection = require("../models/Connection");
const { decrypt, encrypt } = require("../utils/crypto");

const API_URL = "https://graph.instagram.com";

function reauth() {
  return new AppError(
    "Instagram connection expired. Please reconnect.",
    403,
    "INSTAGRAM_REAUTH",
  );
}

async function getAccessToken(conn) {
  if (conn.status === "expired" || !conn.accessToken) throw reauth();

  let token = decrypt(conn.accessToken);
  const refreshAfter = Date.now() + 7 * 24 * 60 * 60 * 1000;
  // expiresAt nahi pata ya abhi 7+ din bache hain: refresh mat karo
  if (!conn.expiresAt || conn.expiresAt.getTime() > refreshAfter) return token;

  const url = new URL(`${API_URL}/refresh_access_token`);
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", token);
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok || !data.access_token) {
    await Connection.updateOne(
      { _id: conn._id },
      { $set: { status: "expired" } },
    );
    throw reauth();
  }

  token = data.access_token;
  const set = { accessToken: encrypt(token), status: "active" };
  if (data.expires_in) {
    set.expiresAt = new Date(Date.now() + data.expires_in * 1000);
    conn.expiresAt = set.expiresAt;
  }
  conn.accessToken = set.accessToken;
  await Connection.updateOne({ _id: conn._id }, { $set: set });
  return token;
}

async function request(conn, path) {
  const token = await getAccessToken(conn);
  const url = new URL(`${API_URL}/${path}`);
  url.searchParams.set("access_token", token);
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok || data.error) {
    if (response.status === 401 || data.error?.code === 190) {
      await Connection.updateOne(
        { _id: conn._id },
        { $set: { status: "expired" } },
      );
      throw reauth();
    }
    throw new AppError(
      "Instagram API request failed",
      response.status >= 400 && response.status < 500 ? response.status : 502,
      "INSTAGRAM_API_ERROR",
    );
  }
  return data;
}

const num = (value) => Number(value || 0);

async function getStats(conn) {
  const profile = await request(
    conn,
    "me?fields=user_id,username,name,profile_picture_url,followers_count,media_count",
  );
  const media = await request(
    conn,
    "me/media?fields=id,caption,like_count,comments_count,timestamp,media_url,thumbnail_url,media_type,permalink&limit=25",
  );
  const rawItems = media.data || [];

  // Views alag insights call se aate hain (instagram_business_manage_insights scope).
  // Best-effort: pehle 10 posts, fail hua to views null hi rahenge.
  const viewsById = new Map();
  await Promise.allSettled(
    rawItems.slice(0, 10).map(async (item) => {
      const d = await request(conn, `${item.id}/insights?metric=views`);
      const v = d.data?.[0]?.values?.[0]?.value ?? d.data?.[0]?.total_value?.value;
      if (typeof v === "number") viewsById.set(item.id, v);
    }),
  );
  const items = rawItems.map((item) => ({
    id: item.id,
    title: item.caption || "",
    publishedAt: item.timestamp,
    thumbnail: item.thumbnail_url || item.media_url || null,
    views: viewsById.get(item.id) ?? null,
    likes: num(item.like_count),
    comments: num(item.comments_count),
    permalink: item.permalink || null,
    mediaType: item.media_type || null,
  }));
  const recent = items.filter(
    (item) => new Date(item.publishedAt).getTime() >= Date.now() - 30 * 86400000,
  );

  return {
    platform: "instagram",
    channel: {
      id: profile.user_id,
      name: profile.name || profile.username,
      thumbnail: profile.profile_picture_url || null,
    },
    followers: profile.followers_count ?? null,
    views: items.some((i) => i.views != null)
      ? items.reduce((total, item) => total + (item.views || 0), 0)
      : null,
    likes: items.reduce((total, item) => total + item.likes, 0),
    recent: {
      days: 30,
      videos: recent.length,
      views: null,
      likes: recent.reduce((total, item) => total + item.likes, 0),
    },
    items,
  };
}

async function getComments(conn, { videoId }) {
  const mediaIds = videoId
    ? [videoId]
    : (
        await request(conn, "me/media?fields=id&limit=5")
      ).data?.map((item) => item.id) || [];
  const comments = [];

  for (const mediaId of mediaIds) {
    const data = await request(
      conn,
      `${mediaId}/comments?fields=text,username,like_count&limit=50`,
    );
    comments.push(
      ...(data.data || []).map((comment) => ({
        text: comment.text || "",
        author: comment.username || "Instagram user",
        likes: num(comment.like_count),
        platform: "instagram",
      })),
    );
  }
  return comments;
}

module.exports = { getStats, getComments };
