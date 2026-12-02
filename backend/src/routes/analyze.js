const express = require("express");
const { ipKeyGenerator, rateLimit } = require("express-rate-limit");
const { z } = require("zod");
const auth = require("../middleware/auth");
const validate = require("../middleware/validate");
const { analyzeComments, analyzeFresh } = require("../services/analyze");
const { fetchTrends } = require("../services/trends");
const { expandScript } = require("../services/script");

const router = express.Router();
router.use(auth);

const analyzeLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyGenerator: (req) =>
    req.user?._id ? String(req.user._id) : ipKeyGenerator(req.ip),
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests. Wait 15 minutes and try again.",
      },
    });
  },
});

const preferenceChipsSchema = z
  .object({
    format: z.string().max(50).optional(),
    tone: z.string().max(50).optional(),
    count: z.coerce.number().int().min(1).max(10).optional(),
  })
  .optional();

// source=comments: platform required except for combined mode.
const bodySchema = z
  .object({
    source: z.enum(["comments", "fresh"]),
    platform: z.enum(["youtube", "instagram", "x", "linkedin"]).optional(),
    mode: z
      .enum(["per_video", "channel_wide", "combined"])
      .default("per_video"),
    videoId: z.string().max(200).optional(),
    preference: z.string().max(300).optional(),
    preferenceChips: preferenceChipsSchema,
    // Regenerate / "more like this" ke liye — "make it shorter", "storytelling format"
    extraInstruction: z.string().max(200).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.source === "comments" && d.mode !== "combined" && !d.platform) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "platform is required unless mode is combined",
        path: ["platform"],
      });
    }

    if (d.platform === "youtube" && d.videoId && !/^[\w-]{11}$/.test(d.videoId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Must be an 11-character YouTube video ID",
        path: ["videoId"],
      });
    }
  });

router.post(
  "/",
  analyzeLimit,
  validate(bodySchema, "body"),
  async (req, res, next) => {
    try {
      const {
        source,
        platform,
        mode,
        videoId,
        preference,
        preferenceChips,
        extraInstruction,
      } = req.valid.body;

      const { user } = req;
      const language = user.language || "english";
      const niche = user.niche;

      let result;

      if (source === "fresh") {
        // Fresh mode: no comments, trends from all connected platforms
        result = await analyzeFresh({
          userId: user._id,
          niche,
          language,
          preference,
          preferenceChips,
          extraInstruction,
        });
      } else {
        // Comments mode: fetch trends for the platform, then analyze
        let trends = [];
        try {
          const platforms =
            mode === "combined" ? ["youtube", "instagram"] : [platform];
          const trendsResult = await fetchTrends(user._id, platforms, niche);
          trends = Object.values(trendsResult).flatMap((t) => t.trends || []);
        } catch (e) {
          console.warn("Trends fetch failed, continuing:", e.message);
        }

        result = await analyzeComments({
          userId: user._id,
          platform,
          mode,
          videoId,
          preference,
          preferenceChips,
          extraInstruction,
          language,
          niche,
          trends,
        });
      }

      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  },
);

const scriptSchema = z.object({
  title: z.string().trim().min(3).max(200),
  scriptOutline: z.string().max(5000).optional(),
  thumbnailConcept: z.string().max(2000).optional(),
  platform: z.enum(["youtube", "instagram", "x", "linkedin"]).optional(),
  length: z.enum(["short", "medium", "long"]).default("short"),
});

// Idea ko poori script mein expand karo
router.post("/script", analyzeLimit, validate(scriptSchema, "body"), async (req, res, next) => {
  try {
    const { title, scriptOutline, thumbnailConcept, platform, length } = req.valid.body;
    const script = await expandScript({
      idea: { title, scriptOutline, thumbnailConcept },
      platform,
      length,
      language: req.user.language || "english",
    });
    res.json({ data: { script } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
