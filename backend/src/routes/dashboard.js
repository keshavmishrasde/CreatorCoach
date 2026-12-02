const express = require("express");
const { z } = require("zod");
const auth = require("../middleware/auth");
const validate = require("../middleware/validate");
const AppError = require("../utils/AppError");
const Connection = require("../models/Connection");
const { PLATFORMS } = require("../config/platforms");
const { getProvider } = require("../providers");
const { cleanComments } = require("../services/commentCleaner");

const router = express.Router();
router.use(auth);

const paramsSchema = z.object({ platform: z.enum(PLATFORMS) });
const commentsQuery = z.object({
  videoId: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(10).max(100).default(100),
});

// Tokens select:false hain, isliye yahan explicitly maange
async function getConnection(userId, platform) {
  const conn = await Connection.findOne({ user: userId, platform }).select(
    "+accessToken +refreshToken",
  );
  if (!conn)
    throw new AppError(`${platform} is not connected`, 404, "NOT_CONNECTED");
  return conn;
}

// Stats + video list
router.get("/:platform", validate(paramsSchema, "params"), async (req, res) => {
  const { platform } = req.valid.params;
  const conn = await getConnection(req.user._id, platform);
  const stats = await getProvider(conn).getStats();
  await Connection.updateOne(
    { _id: conn._id },
    { $set: { lastSyncedAt: new Date() } },
  );
  res.json({ data: { platform, mode: conn.mode, stats } });
});

// Cleaned comments (real YouTube ke liye videoId zaroori)
router.get(
  "/:platform/comments",
  validate(paramsSchema, "params"),
  validate(commentsQuery, "query"),
  async (req, res) => {
    const { platform } = req.valid.params;
    const { videoId, limit } = req.valid.query;
    const conn = await getConnection(req.user._id, platform);

    if (conn.mode === "real" && !videoId)
      throw new AppError("videoId is required", 400, "VIDEO_ID_REQUIRED");
    if (
      platform === "youtube" &&
      videoId &&
      !/^[\w-]{11}$/.test(videoId)
    ) {
      throw new AppError(
        "must be an 11-character YouTube video id",
        400,
        "VALIDATION_ERROR",
      );
    }

    const raw = await getProvider(conn).getComments({ videoId });
    const { comments, summary } = cleanComments(raw, { max: limit });

    res.json({
      data: {
        platform,
        mode: conn.mode,
        summary,
        // Author ka naam response mein nahi bhejte, UI mein kabhi dikhana nahi hai
        comments: comments.map(({ text, likes, platform }) => ({
          text,
          likes,
          platform,
        })),
      },
    });
  },
);

module.exports = router;
