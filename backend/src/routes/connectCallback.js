const express = require("express");
const env = require("../config/env");
const AppError = require("../utils/AppError");
const User = require("../models/User");
const Connection = require("../models/Connection");
const { verifyState } = require("../utils/jwt");
const { encrypt } = require("../utils/crypto");
const { YT_SCOPE, exchangeCode } = require("../providers/youtubeAuth");
const {
  exchangeCode: exchangeInstagramCode,
} = require("../providers/instagramAuth");

// Yeh router auth middleware ke BAHAR hai. Google browser redirect karta hai,
// usme Authorization header nahi hota. User ki pehchan "state" se aati hai.
const router = express.Router();

router.get("/youtube/callback", async (req, res) => {
  const back = (query) =>
    res.redirect(`${env.CLIENT_ORIGIN}/settings?${query}`);

  try {
    const { code, state, error } = req.query;
    if (error) return back("error=access_denied");
    if (typeof code !== "string" || typeof state !== "string") {
      throw new AppError("Missing code or state", 400, "BAD_OAUTH_CALLBACK");
    }

    let payload;
    try {
      payload = verifyState(state, "connect_youtube");
    } catch {
      throw new AppError("Invalid or expired state", 400, "INVALID_STATE");
    }

    const userExists = await User.exists({ _id: payload.uid });
    if (!userExists) throw new AppError("User not found", 401, "UNAUTHORIZED");

    const tokens = await exchangeCode(code);
    if (!tokens.access_token) {
      throw new AppError("No access token from Google", 502, "OAUTH_FAILED");
    }
    // User consent screen par checkbox untick kar sakta hai
    const grantedScopes = tokens.scope || "";
    if (
      !grantedScopes.includes("youtube.readonly") &&
      !grantedScopes.includes("youtube.force-ssl")
    ) {
      throw new AppError(
        "YouTube permission not granted",
        403,
        "INSUFFICIENT_SCOPE",
      );
    }

    const set = {
      mode: "real",
      status: "active",
      accessToken: encrypt(tokens.access_token),
    };
    if (tokens.expiry_date) set.expiresAt = new Date(tokens.expiry_date);
    if (tokens.refresh_token) set.refreshToken = encrypt(tokens.refresh_token);

    await Connection.findOneAndUpdate(
      { user: payload.uid, platform: "youtube" },
      { $set: set },
      { upsert: true, setDefaultsOnInsert: true },
    );

    back("connected=youtube");
  } catch (err) {
    // Tokens kabhi log nahi karte, sirf code
    console.error("YouTube connect failed:", err.code || err.message);
    const code = err.code || "CONNECT_FAILED";
    back(`error=${encodeURIComponent(code)}`);
  }
});

router.get("/instagram/callback", async (req, res) => {
  const back = (query) =>
    res.redirect(`${env.CLIENT_ORIGIN}/settings?${query}`);

  try {
    const { code, state, error } = req.query;
    if (error) return back("error=access_denied");
    if (typeof code !== "string" || typeof state !== "string") {
      throw new AppError("Missing code or state", 400, "BAD_OAUTH_CALLBACK");
    }

    let payload;
    try {
      payload = verifyState(state, "connect_instagram");
    } catch {
      throw new AppError("Invalid or expired state", 400, "INVALID_STATE");
    }

    const userExists = await User.exists({ _id: payload.uid });
    if (!userExists) throw new AppError("User not found", 401, "UNAUTHORIZED");

    const tokens = await exchangeInstagramCode(code);
    const set = {
      mode: "real",
      status: "active",
      accessToken: encrypt(tokens.access_token),
    };
    if (tokens.expires_in) {
      set.expiresAt = new Date(Date.now() + tokens.expires_in * 1000);
    }

    await Connection.findOneAndUpdate(
      { user: payload.uid, platform: "instagram" },
      { $set: set },
      { upsert: true, setDefaultsOnInsert: true },
    );

    back("connected=instagram");
  } catch (err) {
    console.error("Instagram connect failed:", err.code || err.message);
    const code = err.code || "CONNECT_FAILED";
    back(`error=${encodeURIComponent(code)}`);
  }
});

module.exports = router;
