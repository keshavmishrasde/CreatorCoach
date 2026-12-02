const AppError = require("../utils/AppError");
const User = require("../models/User");
const { verifyAccessToken } = require("../utils/jwt");

async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");
    if (scheme !== "Bearer" || !token) {
      throw new AppError(
        "Missing or invalid Authorization header",
        401,
        "UNAUTHORIZED",
      );
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new AppError("Token invalid or expired", 401, "INVALID_TOKEN");
    }

    const user = await User.findById(payload.sub);
    if (!user) throw new AppError("User not found", 401, "UNAUTHORIZED");

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = auth;
