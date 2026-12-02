// ffmpeg / ffprobe ke thin wrappers. spawn + args array use hota hai (shell nahi),
// isliye file names se command injection ka khatra nahi.
const { spawn } = require("child_process");
const AppError = require("../utils/AppError");

const ffmpegBin = () => process.env.FFMPEG_PATH || "ffmpeg";
const ffprobeBin = () => process.env.FFPROBE_PATH || "ffprobe";

function run(cmd, args, { timeoutMs = 10 * 60 * 1000 } = {}) {
  return new Promise((resolve, reject) => {
    let stdout = "";
    let stderr = "";
    const child = spawn(cmd, args, { windowsHide: true });
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new AppError("Video processing timed out", 504, "FFMPEG_TIMEOUT"));
    }, timeoutMs);

    child.stdout.on("data", (d) => (stdout += d));
    // stderr bahut bada ho sakta hai, sirf aakhri hissa rakho
    child.stderr.on("data", (d) => (stderr = (stderr + d).slice(-4000)));
    child.on("error", (err) => {
      clearTimeout(timer);
      if (err.code === "ENOENT") {
        return reject(
          new AppError(
            `ffmpeg not found. Install it and add it to PATH, or set FFMPEG_PATH / FFPROBE_PATH in .env (tried "${cmd}")`,
            503,
            "FFMPEG_NOT_FOUND",
          ),
        );
      }
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) return resolve({ stdout, stderr });
      console.error(`${cmd} failed:`, stderr.slice(-800));
      reject(new AppError("Could not process this video", 422, "FFMPEG_FAILED"));
    });
  });
}

// { duration, width, height, hasVideo, hasAudio }
async function probe(file) {
  const { stdout } = await run(
    ffprobeBin(),
    ["-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height", "-of", "json", file],
    { timeoutMs: 30 * 1000 },
  );
  let info;
  try {
    info = JSON.parse(stdout);
  } catch {
    throw new AppError("This file is not a readable video", 422, "NOT_A_VIDEO");
  }
  const v = (info.streams || []).find((s) => s.codec_type === "video");
  const duration = Number(info.format?.duration);
  if (!v || !Number.isFinite(duration) || duration <= 0) {
    throw new AppError("This file is not a readable video", 422, "NOT_A_VIDEO");
  }
  return {
    duration,
    width: v.width || 0,
    height: v.height || 0,
    hasAudio: (info.streams || []).some((s) => s.codec_type === "audio"),
  };
}

// Gemini ko bhejne ke liye chhota (360p, kam fps) version
function makeProxy(src, out) {
  return run(
    ffmpegBin(),
    [
      "-y", "-i", src,
      "-vf", "scale=-2:360",
      "-r", "4",
      "-c:v", "libx264", "-preset", "ultrafast", "-crf", "34", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "48k", "-ac", "1", "-ar", "16000",
      "-movflags", "+faststart",
      out,
    ],
    { timeoutMs: 30 * 60 * 1000 },
  );
}

// Original quality mein clip katna. aspect: "vertical" (9:16 center crop) ya "original"
function cutClip(src, out, startSec, durationSec, aspect = "vertical") {
  const args = ["-y", "-ss", String(startSec), "-i", src, "-t", String(durationSec)];
  if (aspect === "vertical") {
    args.push("-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920");
  }
  args.push(
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "128k",
    "-movflags", "+faststart",
    out,
  );
  return run(ffmpegBin(), args, { timeoutMs: 10 * 60 * 1000 });
}

module.exports = { probe, makeProxy, cutClip };
