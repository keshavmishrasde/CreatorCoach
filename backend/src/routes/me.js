const express = require("express");
const { z } = require("zod");
const auth = require("../middleware/auth");
const validate = require("../middleware/validate");
const AppError = require("../utils/AppError");
const User = require("../models/User");
const Connection = require("../models/Connection");
const { fetchVideoMetadata, detectNiche } = require("../services/niche");

const router = express.Router();
router.use(auth); // Saare /me routes login ke peeche

// GET /me — current user ka profile
router.get("/", (req, res) => {
  const { _id, email, name, picture, niche, language } = req.user;
  res.json({
    data: { user: { id: _id, email, name, picture, niche, language } },
  });
});

// POST /me/niche/detect — YouTube videos se niche auto-detect karo
// YouTube connected hona zaroori hai (real mode)
router.post("/niche/detect", async (req, res, next) => {
  try {
    // Tokens chahiye isliye +select
    const conn = await Connection.findOne({
      user: req.user._id,
      platform: "youtube",
      mode: "real",
    }).select("+accessToken +refreshToken");

    if (!conn) {
      throw new AppError(
        "Connect your YouTube account first to detect niche",
        400,
        "YOUTUBE_NOT_CONNECTED",
      );
    }

    const videos = await fetchVideoMetadata(conn);
    const niche = await detectNiche(videos);

    // User ke niche update karo. editedByUser false rakhenge — machine ne detect kiya.
    const updated = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          "niche.topics": niche.topics,
          "niche.keywords": niche.keywords,
          "niche.editedByUser": false,
        },
      },
      { new: true },
    );

    res.json({ data: { niche: updated.niche } });
  } catch (err) {
    next(err);
  }
});

// PATCH /me/niche — user manually niche edit kare
const nicheSchema = z.object({
  topics: z.array(z.string().min(1)).min(1).max(5).optional(),
  keywords: z.array(z.string().min(1)).min(1).max(10).optional(),
});

router.patch(
  "/niche",
  validate(nicheSchema, "body"),
  async (req, res, next) => {
    try {
      const { topics, keywords } = req.valid.body;
      const set = { "niche.editedByUser": true };
      if (topics) set["niche.topics"] = topics;
      if (keywords) set["niche.keywords"] = keywords;

      const updated = await User.findByIdAndUpdate(
        req.user._id,
        { $set: set },
        { new: true },
      );

      res.json({ data: { niche: updated.niche } });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /me/language — user apni language preference set kare
const langSchema = z.object({
  language: z.enum(["english", "hindi", "hinglish"]),
});

router.patch(
  "/language",
  validate(langSchema, "body"),
  async (req, res, next) => {
    try {
      const updated = await User.findByIdAndUpdate(
        req.user._id,
        { $set: { language: req.valid.body.language } },
        { new: true },
      );
      res.json({ data: { language: updated.language } });
    } catch (err) {
      next(err);
    }
  },
);

module.exports = router;
