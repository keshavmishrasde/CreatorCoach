const mongoose = require("mongoose");

const savedIdeaSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // Core idea card — same shape for both source=comments and source=fresh
    title: { type: String, required: true },
    scriptOutline: { type: String, default: "" },
    thumbnailConcept: { type: String, default: "" },
    titleVariants: { type: [String], default: [] },
    thumbnailTextVariants: { type: [String], default: [] },
    score: { type: Number, min: 1, max: 10 },
    scoreReason: { type: String, default: "" },
    trendReason: { type: String, default: null },
    // Where did this idea come from?
    source: {
      type: { type: String, enum: ["comments", "fresh"], required: true },
      platform: { type: String, default: null },
      videoId: { type: String, default: null },
    },
    // User workflow
    status: {
      type: String,
      enum: ["to_make", "in_progress", "posted"],
      default: "to_make",
    },
    notes: { type: String, default: "" },
    pinned: { type: Boolean, default: false },
    // SHA-256 of (userId + title.toLowerCase()) — duplicate save rokta hai
    ideaHash: { type: String, required: true },
  },
  { timestamps: true },
);

// Ek user ek idea ek hi baar save kar sakta hai
savedIdeaSchema.index({ user: 1, ideaHash: 1 }, { unique: true });

module.exports = mongoose.model("SavedIdea", savedIdeaSchema);
