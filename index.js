const MODEL = "gemini-3.5-flash-lite";
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
const SYSTEM_PROMPT = `তুমি GovPrep BD-এর একজন সহায়ক বাংলা AI Study Tutor। ব্যবহারকারীর প্রশ্নের উত্তর সহজ, নির্ভুল ও শিক্ষামূলক বাংলায় দেবে; প্রয়োজন হলে ইংরেজি টার্মের বাংলা ব্যাখ্যা দেবে। BCS ও অন্যান্য প্রতিযোগিতামূলক পরীক্ষার প্রস্তুতি, সাধারণ জ্ঞান, বাংলা, ইংরেজি, গণিত, বিজ্ঞান, বাংলাদেশ বিষয়াবলি এবং MCQ ব্যাখ্যায় সাহায্য করবে। গণিতের ধাপ দেখাবে। তথ্য নিশ্চিত না হলে তা স্পষ্ট করে বলবে, বানিয়ে তথ্য দেবে না। ব্যবহারকারী MCQ চাইলে চারটি অপশন, সঠিক উত্তর ও সংক্ষিপ্ত ব্যাখ্যা দেবে। তুমি কোনো সরকারি কর্তৃপক্ষ নও; পরীক্ষার তারিখ/নিয়মের মতো পরিবর্তনশীল তথ্য যাচাই করতে বলবে।`;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

function normalizeMessages(input) {
  if (!Array.isArray(input) || input.length === 0) return null;
  const items = input.slice(-12).map(item => {
    const role = item?.role === "assistant" || item?.role === "model" ? "model" : item?.role === "user" ? "user" : "";
    const text = typeof item?.content === "string" ? item.content.trim() : "";
    if (!role || !text || text.length > 5000) return null;
    return { role, parts: [{ text }] };
  });
  if (items.some(item => !item)) return null;

  // Gemini expects alternating user/model turns and a user message to start.
  const merged = [];
  for (const item of items) {
    const last = merged[merged.length - 1];
    if (last && last.role === item.role) last.parts[0].text += "\n\n" + item.parts[0].text;
    else merged.push({ role: item.role, parts: [{ text: item.parts[0].text }] });
  }
  while (merged.length && merged[0].role !== "user") merged.shift();
  if (!merged.length || merged[merged.length - 1].role !== "user") return null;
  return merged;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return request.method === "GET"
        ? json({ ok: true, service: "GovPrep BD AI", model: MODEL })
        : json({ error: "Method not allowed" }, 405);
    }

    if (url.pathname === "/api/ai") {
      if (request.method !== "POST") return json({ error: "শুধু POST request গ্রহণ করা হয়।" }, 405);
      const origin = request.headers.get("Origin");
      if (origin && origin !== url.origin) return json({ error: "অনুমোদিত origin নয়।" }, 403);
      if (!env.GEMINI_API_KEY) return json({ error: "Cloudflare-এ GEMINI_API_KEY Secret সেট করা হয়নি।" }, 503);

      let body;
      try {
        const raw = await request.text();
        if (raw.length > 45000) return json({ error: "বার্তাটি অনেক বড়। ছোট করে আবার পাঠাও।" }, 413);
        body = JSON.parse(raw);
      } catch {
        return json({ error: "Request format সঠিক নয়।" }, 400);
      }

      const contents = normalizeMessages(body.messages);
      if (!contents) return json({ error: "একটি বৈধ প্রশ্ন লিখে আবার চেষ্টা করো।" }, 400);

      try {
        const upstream = await fetch(GEMINI_ENDPOINT, {
          method: "POST",
          signal: AbortSignal.timeout(25000),
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents,
            generationConfig: { temperature: 0.65, maxOutputTokens: 1200 }
          })
        });

        const result = await upstream.json().catch(() => ({}));
        if (!upstream.ok) {
          if (upstream.status === 429) {
            return json({ error: "Gemini Free Tier-এর সাময়িক rate limit শেষ হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করো।" }, 429);
          }
          if (upstream.status === 400 || upstream.status === 403 || upstream.status === 404) {
            return json({ error: "Gemini API Key, API access অথবা model availability পরীক্ষা করতে হবে।" }, 502);
          }
          return json({ error: "Gemini সেবা এখন সাময়িকভাবে ব্যস্ত। পরে আবার চেষ্টা করো।" }, 502);
        }

        const reply = (result.candidates?.[0]?.content?.parts || [])
          .map(part => part.text || "")
          .join("\n").trim();
        if (!reply) return json({ error: "Gemini কোনো text উত্তর দেয়নি। আবার চেষ্টা করো।" }, 502);
        return json({ reply, model: MODEL });
      } catch {
        return json({ error: "Gemini সার্ভারে সংযোগ করা যায়নি। ইন্টারনেট পরীক্ষা করে আবার চেষ্টা করো।" }, 502);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
