import { describe, expect, it, vi } from "vitest";
import { sendWithResend } from "./ResendOutreachService";

describe("sendWithResend", () => {
  it("sends one plain-text message with the server key", async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      Promise.resolve(
        new Response(JSON.stringify({ id: "email_123" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    await expect(
      sendWithResend(
        {
          apiKey: "re_secret",
          fromEmail: "sender@example.com",
          fromName: "Taylor",
          toEmail: "editor@publisher.example",
          subject: "Resource for your guide",
          body: "A short message.",
          idempotencyKey: "draft_123",
        },
        fetcher,
      ),
    ).resolves.toEqual({ id: "email_123" });

    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({
      Authorization: "Bearer re_secret",
      "Content-Type": "application/json",
      "Idempotency-Key": "draft_123",
      "User-Agent": "OpenSEO/1.0",
    });
    expect(init?.body).toBe(
      JSON.stringify({
        from: "Taylor <sender@example.com>",
        to: ["editor@publisher.example"],
        subject: "Resource for your guide",
        text: "A short message.",
      }),
    );
  });

  it("does not expose provider response bodies on rejected requests", async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      Promise.resolve(
        new Response(JSON.stringify({ message: "private provider detail" }), {
          status: 403,
        }),
      ),
    );

    await expect(
      sendWithResend(
        {
          apiKey: "bad-key",
          fromEmail: "sender@example.com",
          toEmail: "editor@publisher.example",
          subject: "Subject",
          body: "Body",
          idempotencyKey: "draft_456",
        },
        fetcher,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});
