import { z } from "zod";
import { AppError } from "@/server/lib/errors";

const resendResponseSchema = z.object({ id: z.string().min(1) });

export async function sendWithResend(
  input: {
    apiKey: string;
    fromEmail: string;
    fromName?: string;
    toEmail: string;
    subject: string;
    body: string;
    idempotencyKey: string;
  },
  fetcher: typeof fetch = fetch,
) {
  const from = input.fromName
    ? `${input.fromName.replace(/[<>]/g, "")} <${input.fromEmail}>`
    : input.fromEmail;
  const response = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": input.idempotencyKey,
      "User-Agent": "OpenSEO/1.0",
    },
    body: JSON.stringify({
      from,
      to: [input.toEmail],
      subject: input.subject,
      text: input.body,
    }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    throw new AppError(
      response.status >= 500 ? "UPSTREAM_UNAVAILABLE" : "VALIDATION_ERROR",
    );
  }

  const parsed = resendResponseSchema.safeParse(await response.json());
  if (!parsed.success) throw new AppError("UPSTREAM_UNAVAILABLE");
  return parsed.data;
}
