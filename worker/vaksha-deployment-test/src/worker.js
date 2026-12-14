
export default {
  async fetch(request, env) {

    // Health check
    if (request.method === "GET") {
      return Response.json({
        status: "online",
        project: "VAKSHA",
        model: "@cf/google/gemma-4-26b-a4b-it"
      });
    }

    // Accept POST requests only
    if (request.method !== "POST") {
      return Response.json(
        { error: "Method not allowed. Use POST." },
        { status: 405 }
      );
    }

    try {
      const body = await request.json();
      const prompt = body.prompt;

      if (typeof prompt !== "string" || !prompt.trim()) {
        return Response.json(
          { error: "Please provide a valid prompt." },
          { status: 400 }
        );
      }

      // Call Gemma 4 through Cloudflare Workers AI
      const result = await env.AI.run(
        "@cf/google/gemma-4-26b-a4b-it",
        {
          messages: [
            {
              role: "system",
              content: "You are a helpful multilingual assistant. Respond in the language used by the user."
            },
            {
              role: "user",
              content: prompt
            }
          ],
          chat_template_kwargs: {
            enable_thinking: false
          }
        }
      );

      return Response.json({
        success: true,
        model: "@cf/google/gemma-4-26b-a4b-it",
        result: result
      });

    } catch (error) {
      console.error("VAKSHA inference error:", error);

      return Response.json(
        { error: "AI inference failed. Check Worker logs." },
        { status: 500 }
      );
    }
  }
};
