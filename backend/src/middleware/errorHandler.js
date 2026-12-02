const AppError = require("../utils/AppError");

function notFound(req, res, next) {
  next(
    new AppError(
      `Route not found: ${req.method} ${req.originalUrl}`,
      404,
      "NOT_FOUND",
    ),
  );
}

// Express knows this is an error handler because it has 4 arguments
function errorHandler(err, req, res, next) {
  // express.json() throws this when the body is broken JSON
  if (err.type === "entity.parse.failed") {
    err = new AppError("Invalid JSON body", 400, "INVALID_JSON");
  }

  const status = err.status || 500;
  if (status >= 500) console.error(err); // log only unexpected errors

  let message = err.message;
  if (status >= 500) {
    if (err.message?.includes("503") || err.message?.includes("demand")) {
      message = "AI service is experiencing high demand. Please try again in a moment.";
    } else {
      message = "Something went wrong. Please try again.";
    }
  }

  res.status(status).json({
    error: {
      code: err.code || "INTERNAL",
      message,
    },
  });
}

module.exports = { notFound, errorHandler };
