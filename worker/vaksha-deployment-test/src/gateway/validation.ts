const MAX_PROMPT_CHARS = 2000;

export interface ValidationOutcome {
  ok: boolean;
  prompt?: string;
  status?: number;
  error?: string;
}

export async function validateRequest(request: Request): Promise<ValidationOutcome> {
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return { ok: false, status: 415, error: "Content-Type must be application/json." };
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { ok: false, status: 400, error: "Malformed JSON body." };
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, status: 400, error: "Request body must be a JSON object." };
  }

  const rawPrompt = (body as Record<string, unknown>).prompt;
  if (typeof rawPrompt !== "string") {
    return { ok: false, status: 400, error: "Field 'prompt' must be a string." };
  }

  const trimmed = rawPrompt.normalize("NFC").trim();
  if (!trimmed) {
    return { ok: false, status: 400, error: "Field 'prompt' cannot be empty." };
  }

  if (trimmed.length > MAX_PROMPT_CHARS) {
    return {
      ok: false,
      status: 413,
      error: `Prompt exceeds maximum length of ${MAX_PROMPT_CHARS} characters.`
    };
  }

  return { ok: true, prompt: trimmed };
}