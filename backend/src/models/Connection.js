const mongoose = require("mongoose");
const { PLATFORMS } = require("../config/platforms");

const connectionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    platform: { type: String, enum: PLATFORMS, required: true },
    mode: { type: String, enum: ["real", "demo"], required: true },
    // Step 4 mein AES-256-GCM se encrypt hoke aayenge. Demo mein khali rahenge.
    // select:false = query mein tab tak nahi aate jab tak .select('+accessToken') na likho
    accessToken: { type: String, select: false },
    refreshToken: { type: String, select: false },
    expiresAt: { type: Date },
    lastSyncedAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ["active", "expired", "error"],
      default: "active",
    },
  },
  { timestamps: true },
);

// Ek user, ek platform, ek hi connection. DB khud duplicate rokta hai.
connectionSchema.index({ user: 1, platform: 1 }, { unique: true });

module.exports = mongoose.model("Connection", connectionSchema);
