const { GoogleGenerativeAI } = require("@google/generative-ai");
const env = require("../config/env");

const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);

function getModel(modelName, generationConfig) {
  return genAI.getGenerativeModel({ model: modelName, generationConfig });
}

/**
 * Primary model try karo, failure ya 503 high-demand pe retry aur fallback models use karo.
 */
async function generate(prompt, generationConfig) {
  const models = [
    env.GEMINI_MODEL,
    env.GEMINI_MODEL_FALLBACK,
    "gemini-flash-lite-latest",
    "gemini-3.5-flash-lite",
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  let lastErr;
  for (const modelName of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = await getModel(modelName, generationConfig).generateContent(prompt);
        return result.response.text();
      } catch (err) {
        lastErr = err;
        console.warn(
          `Gemini model ${modelName} failed (attempt ${attempt + 1}): ${err.message}`,
        );
        if (err.status === 503 || err.message?.includes("503") || err.message?.includes("demand")) {
          await new Promise((r) => setTimeout(r, 1200));
        } else {
          break; // agla model try karo
        }
      }
    }
  }
  throw lastErr;
}

/**
 * JSON generate karo. Markdown fences strip karta hai. Ek retry karta hai.
 */
async function generateJSON(prompt) {
  async function attempt() {
    // JSON mode: Gemini khud valid JSON deta hai, markdown fences ka jhanjhat nahi
    const raw = await generate(prompt, {
      responseMimeType: "application/json",
      temperature: 0.8,
    });
    const cleaned = raw
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
    return JSON.parse(cleaned);
  }

  try {
    return await attempt();
  } catch {
    return await attempt();
  }
}

module.exports = { generate, generateJSON };
