import type { Config } from "@netlify/functions";
import { logApiHealth } from "./_lib/db.mts";
import { jsonResponse, readEnv, sanitizeText } from "./_lib/http.mts";

export default async (req: Request) => {
  if (req.method !== "POST") {
    return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
  }

  let body: { crop?: string; symptoms?: string; imageBase64?: string; mimeType?: string; lang?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON payload" }, 400);
  }

  const crop = sanitizeText(body.crop || "Paddy", 60);
  const symptoms = sanitizeText(body.symptoms || "", 400);
  const lang = body.lang === "te" ? "te" : "en";
  const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : "";
  const mimeType = sanitizeText(body.mimeType || "image/jpeg", 40);

  if (!symptoms && !imageBase64) {
    return jsonResponse({ ok: false, error: "Please enter crop symptoms or upload a leaf photo." }, 400);
  }

  if (imageBase64 && imageBase64.length > 5_500_000) {
    return jsonResponse({ ok: false, error: "Image too large. Please upload an image under 4 MB." }, 413);
  }

  const geminiKey = (readEnv("GEMINI_API_KEY") || "").trim();
  if (!geminiKey) {
    return jsonResponse({
      ok: false,
      status: "unconfigured",
      source: "ICAR / PJTSAU Knowledge Base (AI Vision API key pending)",
      requiresEnv: ["GEMINI_API_KEY"],
      message:
        "AI leaf-image diagnosis requires GEMINI_API_KEY configured on Netlify. Use the symptom matcher & ICAR/PJTSAU disease guide below.",
    });
  }

  const start = Date.now();
  try {
    const prompt =
      `You are an Indian agriculture plant-pathology advisor (ICAR/PJTSAU guidelines). ` +
      `Analyze the crop (${crop}) and farmer-described symptoms ("${symptoms || "none provided"}") ` +
      `${imageBase64 ? "along with the attached leaf/plant photo" : ""}. ` +
      `Respond concisely in ${lang === "te" ? "Telugu with English chemical names" : "English"} with: ` +
      `1) Likely condition(s) & confidence disclaimer (recommend local AEO/KVK verification before spraying), ` +
      `2) Key diagnostic signs to verify, 3) Integrated Pest/Disease Management (cultural + biological + recommended chemical active ingredient & dosage).`;

    const parts: Array<Record<string, unknown>> = [{ text: prompt }];
    if (imageBase64) {
      const cleaned = imageBase64.replace(/^data:[^;]+;base64,/, "");
      parts.push({ inline_data: { mime_type: mimeType, data: cleaned } });
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts }] }),
      }
    );
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      const upstreamMsg = errBody?.error?.message ? String(errBody.error.message).slice(0, 160) : `Gemini API HTTP ${res.status}`;
      throw new Error(upstreamMsg);
    }
    const data = await res.json();
    const advice = data?.candidates?.[0]?.content?.parts?.[0]?.text || "No diagnosis returned.";
    await logApiHealth("/api/disease-guide", "gemini-vision", 200, true, Date.now() - start, "OK");

    return jsonResponse({
      ok: true,
      status: "live",
      source: "Gemini Vision + ICAR/PJTSAU Guidance",
      lastUpdated: new Date().toISOString(),
      advice,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Vision request failed";
    await logApiHealth("/api/disease-guide", "gemini-vision", 502, false, Date.now() - start, msg);
    return jsonResponse({ ok: false, status: "unavailable", error: msg }, 502);
  }
};

export const config: Config = {
  path: "/api/disease-guide",
  method: ["POST"],
  rateLimit: {
    action: "rate_limit",
    aggregateBy: ["ip", "domain"],
    windowSize: 60,
    windowLimit: 15,
  },
};
