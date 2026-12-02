const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const env = require("./config/env");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();

const allowed = new Set(
  [env.CLIENT_ORIGIN, ...env.CORS_ORIGINS.split(",")]
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean),
);
const localhostRe = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
app.use(
  cors({
    origin(origin, cb) {
      // origin undefined = curl/Postman/same-origin
      if (!origin || allowed.has(origin)) return cb(null, true);
      if (env.NODE_ENV !== "production" && localhostRe.test(origin))
        return cb(null, true);
      cb(null, false);
    },
  }),
);
app.use(express.json({ limit: "100kb" }));

app.get("/health", (req, res) => {
  const states = ["disconnected", "connected", "connecting", "disconnecting"];
  const db = states[mongoose.connection.readyState] || "unknown";
  const ok = db === "connected";
  res
    .status(ok ? 200 : 503)
    .json({ ok, db, uptime: Math.round(process.uptime()) });
});

// Callback pehle, kyunki yeh login ke bina chalta hai
app.use("/connections", require("./routes/connectCallback"));
app.use("/connections", require("./routes/connections"));
app.use("/auth", require("./routes/auth"));
app.use("/me", require("./routes/me"));
app.use("/dashboard", require("./routes/dashboard"));
app.use("/analyze", require("./routes/analyze"));
app.use("/saved", require("./routes/saved"));
app.use("/insights", require("./routes/insights"));
app.use("/clips", require("./routes/clips"));

app.use(notFound); // always second to last
app.use(errorHandler); // always last

module.exports = app;
