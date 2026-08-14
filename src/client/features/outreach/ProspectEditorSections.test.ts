import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AiDraftSection, ResendSection } from "./ProspectEditorSections";

describe("outreach provider controls", () => {
  it("keeps provider secrets out of the editor and lists supported models", () => {
    const aiMarkup = renderToStaticMarkup(
      createElement(AiDraftSection, {
        templateId: "competitor_gap",
        setTemplateId: vi.fn(),
        model: "minimax/minimax-m3",
        setModel: vi.fn(),
        senderName: "",
        setSenderName: vi.fn(),
        senderCompany: "",
        setSenderCompany: vi.fn(),
        valueReason: "",
        setValueReason: vi.fn(),
        canGenerate: false,
        pending: false,
        onGenerate: vi.fn(),
      }),
    );
    const resendMarkup = renderToStaticMarkup(
      createElement(ResendSection, {
        fromEmail: "",
        setFromEmail: vi.fn(),
        fromName: "",
        setFromName: vi.fn(),
        toEmail: "editor@example.com",
        canSend: false,
        pending: false,
        onSend: vi.fn(),
      }),
    );

    expect(aiMarkup).not.toContain("OpenRouter API key</span>");
    expect(resendMarkup).not.toContain("Resend API key</span>");
    expect(`${aiMarkup}${resendMarkup}`).not.toContain('type="password"');
    expect(aiMarkup).toContain("MiniMax M3");
    expect(aiMarkup).toContain("OpenAI GPT-5.4 Mini");
    expect(aiMarkup).toContain("Google Gemini 2.5 Flash");
    expect(aiMarkup).toContain("Anthropic Claude Sonnet 4.6");
  });
});
