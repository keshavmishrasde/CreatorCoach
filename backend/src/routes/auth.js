const express = require("express");
const { google } = require("googleapis");
const env = require("../config/env");
const AppError = require("../utils/AppError");
const User = require("../models/User");
const { signAccessToken, signState, verifyState } = require("../utils/jwt");

const router = express.Router();

const makeClient = () =>
  new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_REDIRECT_URI,
  );

// Step A: Google ke login page pe bhejo
router.get("/google", (req, res) => {
  const url = makeClient().generateAuthUrl({
    scope: ["openid", "email", "profile"],
    state: signState(),
    prompt: "select_account",
  });
  res.redirect(url);
});

// Step B: Google yahan wapas bhejta hai
router.get("/google/callback", async (req, res, next) => {
  try {
    const { code, state, error } = req.query;

    if (error) {
      return res.redirect(
        `${env.CLIENT_ORIGIN}/auth/callback?error=access_denied`,
      );
    }
    if (typeof code !== "string" || typeof state !== "string") {
      throw new AppError("Missing code or state", 400, "BAD_OAUTH_CALLBACK");
    }

    try {
      verifyState(state);
    } catch {
      throw new AppError("Invalid or expired state", 400, "INVALID_STATE");
    }

    const client = makeClient();
    const { tokens } = await client.getToken(code);

    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: env.GOOGLE_CLIENT_ID,
    });
    const profile = ticket.getPayload();

    if (!profile.email || !profile.email_verified) {
      throw new AppError(
        "Google email not verified",
        403,
        "EMAIL_NOT_VERIFIED",
      );
    }

    const user = await User.findOneAndUpdate(
      { googleId: profile.sub },
      {
        $set: {
          email: profile.email,
          name: profile.name,
          picture: profile.picture,
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );

    const token = signAccessToken(user._id);
    res.redirect(`${env.CLIENT_ORIGIN}/auth/callback?token=${token}`);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
