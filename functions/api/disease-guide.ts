function jsonRes(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function sanitizeText(val: unknown, maxLen = 200): string {
  return String(val ?? "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export const onRequestPost = async (context: { request: Request; env?: { GEMINI_API_KEY?: string } }) => {
  let body: { crop?: string; symptoms?: string; imageBase64?: string; mimeType?: string; lang?: string };
  try {
    body = (await context.request.json()) as typeof body;
  } catch {
    return jsonRes({ ok: false, error: "Invalid JSON payload" }, 400);
  }

  const crop = sanitizeText(body.crop || "Paddy", 60);
  const symptoms = sanitizeText(body.symptoms || "", 400);
  const lang = body.lang === "te" ? "te" : "en";
  const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : "";
  const mimeType = sanitizeText(body.mimeType || "image/jpeg", 40);

  if (!symptoms && !imageBase64) {
    return jsonRes({ ok: false, error: "Please enter crop symptoms or upload a leaf photo." }, 400);
  }

  if (imageBase64 && imageBase64.length > 5_500_000) {
    return jsonRes({ ok: false, error: "Image too large. Please upload an image under 4 MB." }, 413);
  }

  const geminiKey = (context.env?.GEMINI_API_KEY || "").trim();
  if (!geminiKey) {
    return jsonRes({
      ok: false,
      status: "unconfigured",
      source: "ICAR / PJTSAU Knowledge Base (AI Vision API key pending)",
      requiresEnv: ["GEMINI_API_KEY"],
      message:
        "AI leaf-image diagnosis requires GEMINI_API_KEY in Cloudflare environment variables. Showing verified ICAR / PJTSAU symptom matches below.",
    });
  }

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
      const errBody = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      const upstreamMsg = errBody?.error?.message ? String(errBody.error.message).slice(0, 160) : `Gemini API HTTP ${res.status}`;
      throw new Error(upstreamMsg);
    }
    const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const advice = data?.candidates?.[0]?.content?.parts?.[0]?.text || "No diagnosis returned.";

    return jsonRes({
      ok: true,
      status: "live",
      source: "Gemini Vision + ICAR/PJTSAU Guidance",
      lastUpdated: new Date().toISOString(),
      advice,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Vision request failed";
    return jsonRes({ ok: false, status: "unavailable", error: msg }, 502);
  }
};
