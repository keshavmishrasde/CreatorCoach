const { google } = require("googleapis");
const env = require("../config/env");
const { signState } = require("../utils/jwt");

const YT_SCOPES = [
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/youtube.force-ssl",
];
const YT_SCOPE = YT_SCOPES[0];

// Login wale client se alag: iska redirect URI YouTube callback par jata hai
const makeClient = () =>
  new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.YOUTUBE_REDIRECT_URI,
  );

function buildAuthUrl(userId) {
  return makeClient().generateAuthUrl({
    access_type: "offline", // refresh token chahiye
    prompt: "consent", // har baar refresh token milega
    scope: YT_SCOPES,
    state: signState("connect_youtube", { uid: String(userId) }),
  });
}

async function exchangeCode(code) {
  const { tokens } = await makeClient().getToken(code);
  return tokens;
}

module.exports = { YT_SCOPE, YT_SCOPES, makeClient, buildAuthUrl, exchangeCode };
