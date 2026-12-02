const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    googleId: { type: String, required: true, unique: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    name: { type: String, trim: true },
    picture: { type: String },
    niche: {
      topics: { type: [String], default: [] },
      keywords: { type: [String], default: [] },
      editedByUser: { type: Boolean, default: false },
    },
    language: {
      type: String,
      enum: ["english", "hindi", "hinglish"],
      default: "english",
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("User", userSchema);
