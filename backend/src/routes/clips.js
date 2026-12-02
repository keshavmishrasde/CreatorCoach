const crypto = require("crypto");
const express = require("express");
const multer = require("multer");
const { z } = require("zod");
const auth = require("../middleware/auth");
const validate = require("../middleware/validate");
const AppError = require("../utils/AppError");
const env = require("../config/env");
const ClipJob = require("../models/ClipJob");
const clips = require("../services/clips");

const router = express.Router();
router.use(auth);

const idSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, "Invalid job id") });
const clipParams = idSchema.extend({ n: z.coerce.number().int().min(1).max(20) });

const optionsSchema = z
  .object({
    count: z.coerce.number().int().min(1).max(8).default(4),
    minSeconds: z.coerce.number().int().min(8).max(60).default(15),
    maxSeconds: z.coerce.number().int().min(15).max(90).default(45),
    aspect: z.enum(["vertical", "original"]).default("vertical"),
  })
  .refine((o) => o.maxSeconds > o.minSeconds, {
    message: "maxSeconds must be greater than minSeconds",
    path: ["maxSeconds"],
  });

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => clips.ensureDirs().then(() => cb(null, clips.UPLOAD_DIR), cb),
    // User ka file name kabhi disk pe use nahi karte
    filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString("hex")),
  }),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    file.mimetype.startsWith("video/")
      ? cb(null, true)
      : cb(new AppError("Only video files are allowed", 400, "NOT_A_VIDEO")),
});

function uploadVideo(req, res, next) {
  upload.single("video")(req, res, (err) => {
    if (!err) return next();
    if (err.code === "LIMIT_FILE_SIZE")
      return next(new AppError(`Video is larger than ${env.MAX_UPLOAD_MB} MB`, 413, "FILE_TOO_LARGE"));
    if (err instanceof multer.MulterError)
      return next(new AppError(err.message, 400, "UPLOAD_FAILED"));
    next(err);
  });
}

const ACTIVE = ["queued", "analyzing", "cutting"];

router.post("/", uploadVideo, async (req, res, next) => {
  const tmp = req.file?.path;
  try {
    if (!req.file) throw new AppError("Attach a video in the 'video' field", 400, "NO_FILE");
    const parsed = optionsSchema.safeParse(req.body || {});
    if (!parsed.success)
      throw new AppError(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "), 400, "VALIDATION_ERROR");

    if (await ClipJob.exists({ user: req.user._id, status: { $in: ACTIVE } }))
      throw new AppError("You already have a video being processed. Wait for it to finish.", 429, "JOB_IN_PROGRESS");

    const job = await clips.createJob({
      user: req.user,
      tmpFile: tmp,
      originalName: req.file.originalname,
      options: parsed.data,
    });
    res.status(202).json({ data: { job: clips.toDto(job) } });
  } catch (err) {
    if (tmp) require("fs/promises").rm(tmp, { force: true }).catch(() => {});
    next(err);
  }
});

router.get("/", async (req, res) => {
  const jobs = await ClipJob.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(20);
  res.json({ data: { jobs: jobs.map(clips.toDto) } });
});

async function findJob(req) {
  const job = await ClipJob.findOne({ _id: req.valid.params.id, user: req.user._id });
  if (!job) throw new AppError("Clip job not found", 404, "JOB_NOT_FOUND");
  return job;
}

router.get("/:id", validate(idSchema, "params"), async (req, res) => {
  res.json({ data: { job: clips.toDto(await findJob(req)) } });
});

// Auth header chahiye, isliye frontend fetch+blob se download karta hai
router.get("/:id/clips/:n/download", validate(clipParams, "params"), async (req, res) => {
  const job = await findJob(req);
  const clip = job.clips.find((c) => c.index === req.valid.params.n);
  if (!clip) throw new AppError("Clip not found", 404, "CLIP_NOT_FOUND");
  const safe = clip.title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60) || "clip";
  const filePath = clips.clipPath(job._id, clip.file);
  const send = req.query.inline === "1" ? "sendFile" : "download";
  const cb = (err) => {
    if (err && !res.headersSent)
      res.status(404).json({ error: { code: "FILE_GONE", message: "This clip file was deleted. Upload the video again." } });
  };
  if (send === "download") res.download(filePath, `${safe}.mp4`, cb);
  else res.sendFile(filePath, { headers: { "Content-Type": "video/mp4" } }, cb);
});

router.delete("/:id", validate(idSchema, "params"), async (req, res) => {
  const job = await findJob(req);
  if (ACTIVE.includes(job.status))
    throw new AppError("Wait for processing to finish before deleting", 409, "JOB_IN_PROGRESS");
  await clips.removeJob(job);
  res.json({ data: { deleted: true, id: job._id } });
});

module.exports = router;
