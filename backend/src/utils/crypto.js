const crypto = require("crypto");
const env = require("../config/env");

const ALGO = "aes-256-gcm";
const KEY = Buffer.from(env.ENCRYPTION_KEY, "hex"); // 32 bytes

// Output format: iv.authTag.ciphertext (teeno base64)
function encrypt(plain) {
  const iv = crypto.randomBytes(12); // GCM ke liye 12 bytes standard hai
  const cipher = crypto.createCipheriv(ALGO, KEY, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, enc].map((b) => b.toString("base64")).join(".");
}

function decrypt(payload) {
  const parts = String(payload).split(".");
  if (parts.length !== 3) throw new Error("Malformed encrypted value");
  const [iv, tag, enc] = parts.map((p) => Buffer.from(p, "base64"));
  const decipher = crypto.createDecipheriv(ALGO, KEY, iv);
  decipher.setAuthTag(tag); // tamper hua toh final() error dega
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString(
    "utf8",
  );
}

module.exports = { encrypt, decrypt };
