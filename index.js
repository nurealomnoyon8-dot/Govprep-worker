export default {
  async fetch(request, env) {
    return new Response("Worker is connected! API key present: " + Boolean(env.GEMINI_API_KEY), {
      headers: { "content-type": "text/plain; charset=utf-8" }
    });
  }
};
