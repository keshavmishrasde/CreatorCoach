const crypto = require("crypto");
const express = require("express");
const { z } = require("zod");
const auth = require("../middleware/auth");
const validate = require("../middleware/validate");
const AppError = require("../utils/AppError");
const SavedIdea = require("../models/SavedIdea");

const router = express.Router();
router.use(auth);

const platforms = ["youtube", "instagram", "x", "linkedin"];
const idSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, "Invalid idea id"),
});
const sourceSchema = z.object({
  type: z.enum(["comments", "fresh"]),
  platform: z.enum(platforms).nullable().optional(),
  videoId: z.string().max(200).nullable().optional(),
});
const ideaFields = {
  title: z.string().trim().min(1).max(200),
  scriptOutline: z.string().max(10000).optional(),
  thumbnailConcept: z.string().max(2000).optional(),
  titleVariants: z.array(z.string().max(200)).max(3).optional(),
  thumbnailTextVariants: z.array(z.string().max(100)).max(3).optional(),
  score: z.coerce.number().min(1).max(10).optional(),
  scoreReason: z.string().max(2000).optional(),
  trendReason: z.string().max(2000).nullable().optional(),
  source: sourceSchema,
  status: z.enum(["to_make", "in_progress", "posted"]).optional(),
  notes: z.string().max(5000).optional(),
  pinned: z.boolean().optional(),
};
const createSchema = z.object(ideaFields);
const updateSchema = z
  .object({
    title: ideaFields.title.optional(),
    scriptOutline: ideaFields.scriptOutline,
    thumbnailConcept: ideaFields.thumbnailConcept,
    titleVariants: ideaFields.titleVariants,
    thumbnailTextVariants: ideaFields.thumbnailTextVariants,
    score: ideaFields.score,
    scoreReason: ideaFields.scoreReason,
    trendReason: ideaFields.trendReason,
    status: ideaFields.status,
    notes: ideaFields.notes,
    pinned: ideaFields.pinned,
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required",
  });
const pinSchema = z.object({ pinned: z.boolean().optional() });
const querySchema = z.object({
  platform: z.enum(platforms).optional(),
  status: z.enum(["to_make", "in_progress", "posted"]).optional(),
  source: z.enum(["comments", "fresh"]).optional(),
  pinned: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

function ideaHash(userId, title) {
  return crypto
    .createHash("sha256")
    .update(`${String(userId)}:${title.trim().toLowerCase()}`)
    .digest("hex");
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toIdea(idea) {
  return {
    id: idea._id,
    title: idea.title,
    scriptOutline: idea.scriptOutline,
    thumbnailConcept: idea.thumbnailConcept,
    titleVariants: idea.titleVariants,
    thumbnailTextVariants: idea.thumbnailTextVariants,
    score: idea.score,
    scoreReason: idea.scoreReason,
    trendReason: idea.trendReason,
    source: idea.source,
    status: idea.status,
    notes: idea.notes,
    pinned: idea.pinned,
    createdAt: idea.createdAt,
    updatedAt: idea.updatedAt,
  };
}

router.post("/", validate(createSchema, "body"), async (req, res, next) => {
  try {
    const data = req.valid.body;
    const idea = await SavedIdea.create({
      ...data,
      user: req.user._id,
      ideaHash: ideaHash(req.user._id, data.title),
    });
    res.status(201).json({ data: { idea: toIdea(idea) } });
  } catch (err) {
    if (err.code === 11000) {
      return next(
        new AppError(
          "This idea is already saved",
          409,
          "IDEA_ALREADY_SAVED",
        ),
      );
    }
    next(err);
  }
});

router.get("/", validate(querySchema, "query"), async (req, res, next) => {
  try {
    const { platform, status, source, pinned, search, page, limit } =
      req.valid.query;
    const filter = { user: req.user._id };
    if (platform) filter["source.platform"] = platform;
    if (status) filter.status = status;
    if (source) filter["source.type"] = source;
    if (pinned !== undefined) filter.pinned = pinned;
    if (search) {
      const expression = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ title: expression }, { notes: expression }];
    }

    const [ideas, total] = await Promise.all([
      SavedIdea.find(filter)
        .sort({ pinned: -1, updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      SavedIdea.countDocuments(filter),
    ]);

    res.json({
      data: {
        ideas: ideas.map(toIdea),
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", validate(idSchema, "params"), async (req, res, next) => {
  try {
    const idea = await SavedIdea.findOne({
      _id: req.valid.params.id,
      user: req.user._id,
    });
    if (!idea) throw new AppError("Idea not found", 404, "IDEA_NOT_FOUND");
    res.json({ data: { idea: toIdea(idea) } });
  } catch (err) {
    next(err);
  }
});

router.patch(
  "/:id/pin",
  validate(idSchema, "params"),
  validate(pinSchema, "body"),
  async (req, res, next) => {
    try {
      const idea = await SavedIdea.findOne({
        _id: req.valid.params.id,
        user: req.user._id,
      });
      if (!idea) throw new AppError("Idea not found", 404, "IDEA_NOT_FOUND");
      idea.pinned =
        req.valid.body.pinned === undefined
          ? !idea.pinned
          : req.valid.body.pinned;
      await idea.save();
      res.json({ data: { idea: toIdea(idea) } });
    } catch (err) {
      next(err);
    }
  },
);

router.patch(
  "/:id",
  validate(idSchema, "params"),
  validate(updateSchema, "body"),
  async (req, res, next) => {
    try {
      const idea = await SavedIdea.findOne({
        _id: req.valid.params.id,
        user: req.user._id,
      });
      if (!idea) throw new AppError("Idea not found", 404, "IDEA_NOT_FOUND");

      Object.assign(idea, req.valid.body);
      if (req.valid.body.title) {
        idea.ideaHash = ideaHash(req.user._id, req.valid.body.title);
      }
      await idea.save();
      res.json({ data: { idea: toIdea(idea) } });
    } catch (err) {
      if (err.code === 11000) {
        return next(
          new AppError(
            "This idea is already saved",
            409,
            "IDEA_ALREADY_SAVED",
          ),
        );
      }
      next(err);
    }
  },
);

router.delete("/:id", validate(idSchema, "params"), async (req, res, next) => {
  try {
    const deleted = await SavedIdea.findOneAndDelete({
      _id: req.valid.params.id,
      user: req.user._id,
    });
    if (!deleted) throw new AppError("Idea not found", 404, "IDEA_NOT_FOUND");
    res.json({ data: { deleted: true, id: deleted._id } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
