const express = require("express");
const { z } = require("zod");
const auth = require("../middleware/auth");
const validate = require("../middleware/validate");
const AppError = require("../utils/AppError");
const Connection = require("../models/Connection");
const { PLATFORMS, DEMO_PLATFORMS } = require("../config/platforms");
const { buildAuthUrl } = require("../providers/youtubeAuth");
const { buildInstagramAuthUrl } = require("../providers/instagramAuth");

const router = express.Router();
router.use(auth); // is file ke saare routes login ke peeche

const anyPlatform = z.object({ platform: z.enum(PLATFORMS) });
const demoPlatform = z.object({ platform: z.enum(DEMO_PLATFORMS) });

const toDto = (c) => ({
  platform: c.platform,
  connected: true,
  mode: c.mode, // frontend isse "Demo" badge dikhayega
  status: c.status,
  lastSyncedAt: c.lastSyncedAt,
});

// Chaaron platforms ki list. Jo connect nahi, wo "not_connected" (Skip for now)
router.get("/", async (req, res) => {
  const rows = await Connection.find({ user: req.user._id });
  const byPlatform = new Map(rows.map((r) => [r.platform, r]));
  const connections = PLATFORMS.map((p) => {
    const c = byPlatform.get(p);
    return c
      ? toDto(c)
      : {
          platform: p,
          connected: false,
          mode: null,
          status: "not_connected",
          lastSyncedAt: null,
        };
  });
  res.json({ data: { connections } });
});
// YouTube real OAuth: frontend ko Google ka URL milta hai, wo user ko wahan bhejta hai
router.get("/youtube/auth-url", (req, res) => {
  res.json({ data: { url: buildAuthUrl(req.user._id) } });
});

router.get("/instagram/auth-url", (req, res) => {
  res.json({ data: { url: buildInstagramAuthUrl(req.user._id) } });
});

// X / LinkedIn ko demo mode mein "connect" karna
router.post(
  "/:platform/demo",
  validate(demoPlatform, "params"),
  async (req, res) => {
    const { platform } = req.valid.params;
    try {
      const conn = await Connection.create({
        user: req.user._id,
        platform,
        mode: "demo",
      });
      res.status(201).json({ data: { connection: toDto(conn) } });
    } catch (err) {
      if (err.code === 11000) {
        throw new AppError(
          `${platform} is already connected. Disconnect first to connect again.`,
          409,
          "ALREADY_CONNECTED",
        );
      }
      throw err;
    }
  },
);

// Disconnect (connection delete)
router.delete(
  "/:platform",
  validate(anyPlatform, "params"),
  async (req, res) => {
    const { platform } = req.valid.params;
    const deleted = await Connection.findOneAndDelete({
      user: req.user._id,
      platform,
    });
    if (!deleted)
      throw new AppError(`${platform} is not connected`, 404, "NOT_CONNECTED");
    res.json({ data: { platform, disconnected: true } });
  },
);

module.exports = router;
