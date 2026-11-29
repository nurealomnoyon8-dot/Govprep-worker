# GovPrep BD — Gemini AI Update

এই project-এ Gemini 3.5 Flash-Lite Free Tier-এর জন্য Cloudflare Worker API যুক্ত করা হয়েছে। API Key কখনো browser-side JavaScript-এ রাখা হয়নি।

## Cloudflare-এ deploy করার নিয়ম

**গুরুত্বপূর্ণ:** এই আপডেটটি বর্তমান Worker-এর static assets ও Worker backend একসঙ্গে deploy করার জন্য Wrangler ব্যবহার করে। Dashboard-এ শুধু ZIP-এর static files upload করলে `/api/ai` endpoint তৈরি হবে না।

### 1. ZIP Extract
ZIP extract করে project folder-এ `wrangler.jsonc`, `src/`, `assets/`, `data/`, `index.html` দেখতে পাবে।

### 2. Wrangler deploy
Node.js/npm-সহ কম্পিউটার বা GitHub Codespaces/Cloudflare-supported terminal-এ project folder খুলে চালাও:

```bash
npx wrangler login
npx wrangler deploy
```

`wrangler.jsonc`-এর Worker name `odd-flower-1d78` রাখা হয়েছে, যা দেওয়া workers.dev URL-এর নাম থেকে নেওয়া। Cloudflare-এ প্রকৃত Worker script name আলাদা হলে config-এর `name`-এ সেটি বসাবে।

### 3. Gemini API Key Secret সেট করো
Google AI Studio থেকে API Key তৈরি করো: https://aistudio.google.com/apikey

তারপর project folder-এ চালাও:

```bash
npx wrangler secret put GEMINI_API_KEY
```

টার্মিনাল Key চাইলে paste করে Enter দাও। Key terminal history বা source code-এ লিখবে না। Dashboard দিয়েও করা যায়: Workers & Pages → `odd-flower-1d78` → Settings → Variables and Secrets → Add → Secret; Name `GEMINI_API_KEY`, Value তোমার key → Save and deploy.

### 4. Test
Deploy শেষ হলে browser-এ খোলো:

- `https://odd-flower-1d78.nurealomnoyon8.workers.dev/api/health`
- App খুলে header-এর **✨ AI Tutor** চাপো, প্রশ্ন পাঠাও।

## Gemini Free Tier
Backend `gemini-3.5-flash-lite` model ব্যবহার করে। Google-এর Free Tier availability, rate limits ও quotas project/region/model অনুযায়ী পরিবর্তিত হতে পারে। Quota শেষ হলে কিছুক্ষণ পরে আবার চেষ্টা করো। Free Tier ব্যবহারে Google-এর data-use terms প্রযোজ্য।

## Security notes
- API Key শুধু Cloudflare Secret `GEMINI_API_KEY`-এ থাকবে।
- Frontend-এ Key embed করা হয়নি।
- API শুধু একই origin-এর request গ্রহণ করে।
- AI-কে ভুল তথ্য দিতে পারে; পরীক্ষার তারিখ, বিজ্ঞপ্তি ও সরকারি নিয়ম official source দিয়ে যাচাই করবে।


## Validation notes
- Worker JavaScript syntax checked with Node.js.
- Frontend and service-worker JavaScript syntax checked with Node.js.
- JSON/manifest files parsed successfully.
- Worker smoke tests cover health, missing secret, malformed JSON, invalid messages, origin rejection, asset fallback, and a mocked successful Gemini response.
- A real Gemini request cannot be tested until you add your own API key in Cloudflare.
