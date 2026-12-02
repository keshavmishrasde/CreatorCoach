const env = require("../config/env");
const AppError = require("../utils/AppError");
const { signState } = require("../utils/jwt");

const AUTH_URL = "https://www.instagram.com/oauth/authorize";
const TOKEN_URL = "https://api.instagram.com/oauth/access_token";
const LONG_LIVED_TOKEN_URL = "https://graph.instagram.com/access_token";

function assertConfigured() {
  if (
    !env.INSTAGRAM_APP_ID ||
    !env.INSTAGRAM_APP_SECRET ||
    !env.INSTAGRAM_REDIRECT_URI
  ) {
    throw new AppError(
      "Instagram OAuth is not configured on the server",
      400,
      "INSTAGRAM_NOT_CONFIGURED",
    );
  }
}

function buildInstagramAuthUrl(userId) {
  assertConfigured();
  const url = new URL(AUTH_URL);
  url.searchParams.set("client_id", env.INSTAGRAM_APP_ID);
  url.searchParams.set("redirect_uri", env.INSTAGRAM_REDIRECT_URI);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", env.INSTAGRAM_SCOPE);
  url.searchParams.set(
    "state",
    signState("connect_instagram", { uid: String(userId) }),
  );
  return url.toString();
}

async function exchangeCode(rawCode) {
  assertConfigured();
  // Instagram kabhi code ke end mein "#_" laga deta hai, usse hatana zaroori hai
  const code = String(rawCode).replace(/#_$/, "");
  const form = new URLSearchParams({
    client_id: env.INSTAGRAM_APP_ID,
    client_secret: env.INSTAGRAM_APP_SECRET,
    grant_type: "authorization_code",
    redirect_uri: env.INSTAGRAM_REDIRECT_URI,
    code,
  });
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const body = await response.json().catch(() => ({}));
  // Naye API mein response {data:[{access_token,user_id,permissions}]} aata hai, purane mein flat
  const data = Array.isArray(body.data) ? body.data[0] || {} : body;
  if (!response.ok || !data.access_token) {
    console.error(
      "Instagram token exchange failed:",
      body.error_message || body.error?.message || response.status,
    );
    throw new AppError("Instagram token exchange failed", 502, "OAUTH_FAILED");
  }

  const longLivedUrl = new URL(LONG_LIVED_TOKEN_URL);
  longLivedUrl.searchParams.set("grant_type", "ig_exchange_token");
  longLivedUrl.searchParams.set("client_secret", env.INSTAGRAM_APP_SECRET);
  longLivedUrl.searchParams.set("access_token", data.access_token);
  const longLivedResponse = await fetch(longLivedUrl);
  const longLivedData = await longLivedResponse.json().catch(() => ({}));
  if (!longLivedResponse.ok || !longLivedData.access_token) {
    console.error(
      "Instagram long-lived exchange failed:",
      longLivedData.error?.message || longLivedResponse.status,
    );
    throw new AppError(
      "Instagram long-lived token exchange failed",
      502,
      "OAUTH_FAILED",
    );
  }

  return {
    access_token: longLivedData.access_token,
    user_id: data.user_id || null,
    expires_in: longLivedData.expires_in,
  };
}

module.exports = { buildInstagramAuthUrl, exchangeCode };
