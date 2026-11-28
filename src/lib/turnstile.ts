// Cloudflare Turnstile verification (server side).
// Skipped when TURNSTILE_SECRET_KEY is unset (local dev / preview) so flows
// keep working without a secret configured.

export type TurnstileResult = {
  ok: boolean;
  skipped?: boolean;
  error?: string;
};

type Fetcher = typeof fetch;

export async function verifyTurnstileToken(
  token: string | null | undefined,
  fetcher: Fetcher = fetch,
): Promise<TurnstileResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { ok: true, skipped: true };

  if (!token) return { ok: false, error: "missing-token" };

  try {
    const res = await fetcher(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ secret, response: token }),
      },
    );
    const data = (await res.json()) as { success?: boolean };
    if (data.success) return { ok: true };
    return { ok: false, error: "failed" };
  } catch {
    return { ok: false, error: "network" };
  }
}
