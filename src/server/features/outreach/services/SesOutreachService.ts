import {
  SendEmailCommand,
  SESv2Client,
  SESv2ServiceException,
  type SESv2ClientConfig,
} from "@aws-sdk/client-sesv2";
import { AppError } from "@/server/lib/errors";

type SesSendClient = {
  send(command: SendEmailCommand): Promise<{ MessageId?: string }>;
};

type SesClientFactory = (config: SESv2ClientConfig) => SesSendClient;

export class SesOutreachError extends AppError {
  constructor(public readonly deliveryRejected: boolean) {
    super("UPSTREAM_UNAVAILABLE");
    this.name = "SesOutreachError";
  }
}

export async function sendWithSes(
  input: {
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
    sessionToken?: string;
    fromEmail: string;
    fromName?: string;
    toEmail: string;
    subject: string;
    body: string;
  },
  client?: SesSendClient,
  clientFactory: SesClientFactory = (config) => new SESv2Client(config),
) {
  const sender = input.fromName
    ? `${input.fromName.replace(/[<>]/g, "")} <${input.fromEmail}>`
    : input.fromEmail;
  const ses =
    client ??
    clientFactory({
      region: input.region,
      maxAttempts: 1,
      credentials: {
        accessKeyId: input.accessKeyId,
        secretAccessKey: input.secretAccessKey,
        sessionToken: input.sessionToken,
      },
    });

  try {
    const response = await ses.send(
      new SendEmailCommand({
        FromEmailAddress: sender,
        Destination: { ToAddresses: [input.toEmail] },
        Content: {
          Simple: {
            Subject: { Data: input.subject, Charset: "UTF-8" },
            Body: { Text: { Data: input.body, Charset: "UTF-8" } },
          },
        },
      }),
    );
    if (!response.MessageId) throw new SesOutreachError(false);
    return { id: response.MessageId };
  } catch (error) {
    if (error instanceof SesOutreachError) throw error;
    throw new SesOutreachError(
      error instanceof SESv2ServiceException && error.$fault === "client",
    );
  }
}
