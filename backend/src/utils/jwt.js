const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const env = require("../config/env");

function signAccessToken(userId) {
  return jwt.sign({ sub: String(userId), typ: "access" }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function verifyAccessToken(token) {
  const payload = jwt.verify(token, env.JWT_SECRET);
  if (payload.typ !== "access") throw new Error("Wrong token type");
  return payload;
}

// OAuth "state": chhota signed token, 5 min valid
function signState(purpose = "login", extra = {}) {
  return jwt.sign(
    {
      ...extra,
      typ: "oauth_state",
      purpose,
      n: crypto.randomBytes(8).toString("hex"),
    },
    env.JWT_SECRET,
    { expiresIn: "5m" },
  );
}

function verifyState(state, purpose = "login") {
  const payload = jwt.verify(state, env.JWT_SECRET);
  if (payload.typ !== "oauth_state") throw new Error("Wrong token type");
  if (payload.purpose !== purpose) throw new Error("Wrong state purpose");
  return payload;
}

module.exports = { signAccessToken, verifyAccessToken, signState, verifyState };
