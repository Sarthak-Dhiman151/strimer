import { describe, expect, it, vi } from "vitest";

import { verifyTurnstileToken } from "./turnstile";

const jsonResponse = (body: unknown) =>
  ({ json: async () => body }) as unknown as Response;

describe("verifyTurnstileToken", () => {
  it("skips when no secret is configured (local dev)", async () => {
    const fetcher = vi.fn();
    const result = await verifyTurnstileToken(
      null,
      fetcher as unknown as typeof fetch,
    );
    expect(result).toEqual({ ok: true, skipped: true });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects a missing token when a secret exists", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
    try {
      const result = await verifyTurnstileToken(null);
      expect(result).toEqual({ ok: false, error: "missing-token" });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("verifies the token with siteverify and accepts success", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
    try {
      const fetcher = vi
        .fn()
        .mockResolvedValue(jsonResponse({ success: true }));
      const result = await verifyTurnstileToken(
        "tok",
        fetcher as unknown as typeof fetch,
      );
      expect(result).toEqual({ ok: true });
      expect(fetcher.mock.calls[0][0]).toBe(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("rejects when siteverify says the token failed", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
    try {
      const fetcher = vi
        .fn()
        .mockResolvedValue(jsonResponse({ success: false }));
      const result = await verifyTurnstileToken(
        "bad",
        fetcher as unknown as typeof fetch,
      );
      expect(result).toEqual({ ok: false, error: "failed" });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("fails closed on network errors", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
    try {
      const fetcher = vi.fn().mockRejectedValue(new Error("down"));
      const result = await verifyTurnstileToken(
        "tok",
        fetcher as unknown as typeof fetch,
      );
      expect(result).toEqual({ ok: false, error: "network" });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
