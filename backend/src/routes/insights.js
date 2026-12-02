const express = require("express");
const { z } = require("zod");
const auth = require("../middleware/auth");
const validate = require("../middleware/validate");
const { PLATFORMS } = require("../config/platforms");
const { fetchTrends } = require("../services/trends");
const { getBestTime } = require("../services/bestTime");
const { analyzeCompetitorGap } = require("../services/competitor");

const router = express.Router();
router.use(auth);

const querySchema = z.object({
  // "youtube,instagram" string ko array mein convert karo
  platforms: z
    .string()
    .optional()
    .transform((v) =>
      v
        ? v
            .split(",")
            .map((p) => p.trim())
            .filter((p) => PLATFORMS.includes(p))
        : [...PLATFORMS],
    ),
});

// GET /insights/trends?platforms=youtube,instagram,x
router.get(
  "/trends",
  validate(querySchema, "query"),
  async (req, res, next) => {
    try {
      const { platforms } = req.valid.query;
      const trends = await fetchTrends(req.user._id, platforms, req.user.niche);
      res.json({ data: { trends } });
    } catch (err) {
      next(err);
    }
  },
);

router.get("/best-time", async (req, res, next) => {
  try {
    const data = await getBestTime(req.user._id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

const competitorSchema = z.object({
  channels: z
    .array(z.string().url().max(500))
    .min(2)
    .max(3),
});

router.post(
  "/competitor-gap",
  validate(competitorSchema, "body"),
  async (req, res, next) => {
    try {
      const data = await analyzeCompetitorGap(
        req.user._id,
        req.valid.body.channels,
        req.user.niche,
      );
      res.json({ data });
    } catch (err) {
      next(err);
    }
  },
);

module.exports = router;
