const env = require("./src/config/env");
const connectDB = require("./src/config/db");
const app = require("./src/app");

async function start() {
  try {
    await connectDB();
    await require("./src/services/clips").recoverAndCleanup();
    app.listen(env.PORT, () =>
      console.log(`Server running on http://localhost:${env.PORT}`),
    );
  } catch (err) {
    console.error("Failed to start:", err.message);
    process.exit(1);
  }
}

start();
