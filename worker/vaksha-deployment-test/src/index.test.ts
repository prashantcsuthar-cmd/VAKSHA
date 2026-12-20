import { describe, it, expect } from "vitest";
import worker from "./index";
import type { Env } from "./gateway/types";

function makeEnv(): Env {
  return {
    AI: {
      async run(model: string) {
        if (model.includes("llama-guard")) {
          return { response: "SAFE", usage: { neurons: 7 } };
        }
        return {
          choices: [{ message: { content: "Hello from target." } }]
          // Deliberately omit provider usage to test unknown accounting.
        };
      }
    }
  };
}

describe("Worker HTTP API contract", () => {
  it("returns 404 for an unknown POST route without model inference", async () => {
    let calls = 0;
    const env: Env = {
      AI: {
        async run() {
          calls++;
          return {};
        }
      }
    };

    const response = await worker.fetch(
      new Request("https://vaksha.test/not-a-route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "Hello" })
      }),
      env
    );

    const body = await response.json() as { error: string; target_called: boolean };
    expect(response.status).toBe(404);
    expect(body.error).toBe("Route not found.");
    expect(body.target_called).toBe(false);
    expect(calls).toBe(0);
  });

  it("reports null target and total neurons when provider usage is missing", async () => {
    const response = await worker.fetch(
      new Request("https://vaksha.test/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "Hello" })
      }),
      makeEnv()
    );

    const body = await response.json() as {
      audit?: {
        target_called: boolean;
        usage: {
          target_neurons: number | null;
          total_neurons: number | null;
          prompt_tokens: number | null;
          completion_tokens: number | null;
        };
      };
    };

    expect(response.status).toBe(200);
    expect(body.audit?.target_called).toBe(true);
    expect(body.audit?.usage.target_neurons).toBe(null);
    expect(body.audit?.usage.total_neurons).toBe(null);
    expect(body.audit?.usage.prompt_tokens).toBe(null);
    expect(body.audit?.usage.completion_tokens).toBe(null);
  });
});
