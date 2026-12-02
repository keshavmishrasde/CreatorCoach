const mongoose = require("mongoose");

const clipSchema = new mongoose.Schema(
  {
    index: { type: Number, required: true },
    title: String,
    hook: String,
    reason: String,
    score: Number,
    startSec: Number,
    endSec: Number,
    file: String, // server-side file name, client ko kabhi nahi bhejte
    sizeBytes: Number,
  },
  { _id: false },
);

const clipJobSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: {
      type: String,
      enum: ["queued", "analyzing", "cutting", "done", "error"],
      default: "queued",
    },
    stage: { type: String, default: "Waiting in queue" },
    originalName: String,
    durationSec: Number,
    options: {
      count: Number,
      minSeconds: Number,
      maxSeconds: Number,
      aspect: { type: String, enum: ["vertical", "original"] },
    },
    clips: { type: [clipSchema], default: [] },
    error: { code: String, message: String },
  },
  { timestamps: true },
);

module.exports = mongoose.model("ClipJob", clipJobSchema);
