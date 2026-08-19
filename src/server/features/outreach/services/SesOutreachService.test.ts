import { describe, expect, it, vi } from "vitest";
import { MessageRejected, type SendEmailCommand } from "@aws-sdk/client-sesv2";
import { SesOutreachError, sendWithSes } from "./SesOutreachService";

const input = {
  region: "us-east-1",
  accessKeyId: "access-key",
  secretAccessKey: "secret-key",
  fromEmail: "sender@example.com",
  toEmail: "editor@publisher.example",
  subject: "Resource for your guide",
  body: "A short message.",
};

describe("sendWithSes", () => {
  it("sends one plain-text message with the configured AWS credentials", async () => {
    const send = vi.fn(async (_command: SendEmailCommand) => ({
      MessageId: "ses_123",
    }));

    await expect(
      sendWithSes(
        {
          ...input,
          fromName: "Taylor",
        },
        { send },
      ),
    ).resolves.toEqual({ id: "ses_123" });

    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0]?.[0].input).toEqual({
      FromEmailAddress: "Taylor <sender@example.com>",
      Destination: { ToAddresses: ["editor@publisher.example"] },
      Content: {
        Simple: {
          Subject: { Data: "Resource for your guide", Charset: "UTF-8" },
          Body: { Text: { Data: "A short message.", Charset: "UTF-8" } },
        },
      },
    });
  });

  it("disables SDK retries for non-idempotent SES sends", async () => {
    const send = vi.fn(async (_command: SendEmailCommand) => ({
      MessageId: "ses_123",
    }));
    const clientFactory = vi.fn(() => ({ send }));

    await sendWithSes(input, undefined, clientFactory);

    expect(clientFactory).toHaveBeenCalledWith(
      expect.objectContaining({ maxAttempts: 1 }),
    );
  });

  it("does not expose AWS errors", async () => {
    const send = vi.fn(async (_command: SendEmailCommand) => {
      throw new Error("private AWS detail");
    });

    await expect(sendWithSes(input, { send })).rejects.toMatchObject({
      code: "UPSTREAM_UNAVAILABLE",
    });
  });

  it("marks explicit SES client rejections as safe to retry", async () => {
    const send = vi.fn(async (_command: SendEmailCommand) => {
      throw new MessageRejected({
        $metadata: { httpStatusCode: 400 },
        message: "rejected",
      });
    });

    try {
      await sendWithSes(input, { send });
      throw new Error("expected sendWithSes to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(SesOutreachError);
      if (error instanceof SesOutreachError) {
        expect(error.deliveryRejected).toBe(true);
      }
    }
  });
});
