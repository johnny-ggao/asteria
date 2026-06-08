import { describe, expect, test } from "bun:test";
import {
  ConversationContextResponseSchema,
  ConversationListResponseSchema,
  ConversationListItemSchema,
  ConversationSchema,
  MessageListResponseSchema,
  MessageSchema,
  CreateConversationRequestSchema,
  PostMessageRequestSchema,
  UpdateConversationRequestSchema,
  type Conversation,
  type Message,
} from "./conversation";

describe("Conversation + Message schemas", () => {
  const conv: Conversation = {
    id: "c-01" as Conversation["id"],
    agentId: "local-work-agent" as Conversation["agentId"],
    title: "Hello",
    permissionMode: "default",
    workingDirectory: null,
    modelRef: null,
    pinned: false,
    archived: false,
    createdAt: "2026-04-26T00:00:00.000Z" as Conversation["createdAt"],
    updatedAt: "2026-04-26T00:00:00.000Z" as Conversation["updatedAt"],
  };
  const msg: Message = {
    id: "m-01" as Message["id"],
    conversationId: conv.id,
    role: "user",
    content: "Hi",
    runId: null,
    createdAt: "2026-04-26T00:00:00.000Z" as Message["createdAt"],
    attachments: [],
  };

  test("ConversationSchema parses sample", () => {
    expect(ConversationSchema.parse(conv)).toEqual(conv);
  });

  test("MessageSchema accepts user/assistant/system roles", () => {
    expect(MessageSchema.parse(msg).role).toBe("user");
    expect(MessageSchema.parse({ ...msg, role: "assistant" }).role).toBe("assistant");
    expect(MessageSchema.parse({ ...msg, role: "system" }).role).toBe("system");
  });

  test("MessageSchema accepts persisted attachments", () => {
    const parsed = MessageSchema.parse({
      ...msg,
      attachments: [
        {
          id: "att-01",
          blobId: "blob-01",
          kind: "image",
          displayName: "screenshot.png",
          mimeType: "image/png",
          sizeBytes: 123,
          contentUrl: "/v1/attachments/att-01/content",
          createdAt: "2026-04-26T00:00:00.000Z",
        },
      ],
    });

    expect(parsed.attachments).toHaveLength(1);
    expect(parsed.attachments[0].kind).toBe("image");
  });

  test("MessageSchema rejects 'tool' role", () => {
    expect(() => MessageSchema.parse({ ...msg, role: "tool" })).toThrow();
  });

  test("CreateConversationRequest: only agentId required", () => {
    const r = CreateConversationRequestSchema.parse({ agentId: "x" });
    expect(r.agentId).toBe("x");
    expect(r.title).toBeUndefined();
    expect(r.permissionMode).toBe("default");
  });

  test("CreateConversationRequest accepts optional client id", () => {
    const r = CreateConversationRequestSchema.parse({
      agentId: "x",
      id: "conv-client-1",
    });
    expect(r.id).toBe("conv-client-1");
  });

  test("CreateConversationRequest accepts Codex-style permission modes", () => {
    const r = CreateConversationRequestSchema.parse({
      agentId: "x",
      permissionMode: "read_only",
    });
    expect(r.permissionMode).toBe("read_only");
    expect(
      CreateConversationRequestSchema.parse({
        agentId: "x",
        permissionMode: "full_access",
      }).permissionMode,
    ).toBe("full_access");
    expect(
      CreateConversationRequestSchema.parse({
        agentId: "x",
        permissionMode: "auto_review",
      }).permissionMode,
    ).toBe("auto_review");
  });

  test("CreateConversationRequest maps legacy policy mode to default", () => {
    const r = CreateConversationRequestSchema.parse({
      agentId: "x",
      permissionMode: "policy",
    });
    expect(r.permissionMode).toBe("default");
  });

  test("UpdateConversationRequest requires at least one patch field", () => {
    expect(UpdateConversationRequestSchema.parse({ permissionMode: "full_access" }).permissionMode).toBe("full_access");
    expect(UpdateConversationRequestSchema.parse({ workingDirectory: null }).workingDirectory).toBeNull();
    expect(() => UpdateConversationRequestSchema.parse({})).toThrow();
  });

  test("route response schemas parse list and context payloads", () => {
    const listItem = { ...conv, messageCount: 0, wordCount: 0, preview: "" };
    expect(ConversationListResponseSchema.parse({ items: [listItem] }).items[0]?.id).toBe(conv.id);
    expect(MessageListResponseSchema.parse({ items: [msg] }).items[0]?.role).toBe("user");
    expect(ConversationContextResponseSchema.parse({
      conversationId: conv.id,
      summary: "",
      summarizedThroughMessageId: null,
      rawItemCount: 0,
      updatedAt: null,
      budget: { windowTokens: 0, ratio: 0.5, usedTokens: 0, budgetTokens: 0 },
      skillIndex: [],
      retainedTurns: { count: 0 },
    }).rawItemCount).toBe(0);
  });

  test("route response schemas reject extra fields", () => {
    expect(() => ConversationListResponseSchema.parse({ items: [], total: 0 })).toThrow();
    expect(() => ConversationContextResponseSchema.parse({
      conversationId: conv.id,
      summary: "",
      summarizedThroughMessageId: null,
      rawItemCount: 0,
      updatedAt: null,
      budget: { windowTokens: 0, ratio: 0.5, usedTokens: 0, budgetTokens: 0 },
      skillIndex: [],
      retainedTurns: { count: 0 },
      extra: true,
    })).toThrow();
  });

  test("ConversationContextResponse parses a populated rich view", () => {
    const parsed = ConversationContextResponseSchema.parse({
      conversationId: conv.id,
      summary: "Earlier turns condensed.",
      summarizedThroughMessageId: "m-42",
      rawItemCount: 7,
      updatedAt: "2026-05-31T00:00:00.000Z",
      budget: {
        windowTokens: 200000,
        ratio: 0.5,
        usedTokens: 1234,
        budgetTokens: 100000,
      },
      skillIndex: [
        { name: "browser", whenToUse: "When the task needs a real browser." },
        { name: "files", whenToUse: "When reading or writing local files." },
      ],
      retainedTurns: { count: 3 },
    });
    expect(parsed.budget.windowTokens).toBe(200000);
    expect(parsed.budget.usedTokens).toBe(1234);
    expect(parsed.skillIndex[0]?.name).toBe("browser");
    expect(parsed.retainedTurns.count).toBe(3);
  });

  test("ConversationContextResponse parses the fresh (empty) shape", () => {
    const parsed = ConversationContextResponseSchema.parse({
      conversationId: conv.id,
      summary: "",
      summarizedThroughMessageId: null,
      rawItemCount: 0,
      updatedAt: null,
      budget: { windowTokens: 128000, ratio: 0.5, usedTokens: 0, budgetTokens: 64000 },
      skillIndex: [],
      retainedTurns: { count: 0 },
    });
    expect(parsed.summary).toBe("");
    expect(parsed.skillIndex).toEqual([]);
    expect(parsed.retainedTurns.count).toBe(0);
    expect(parsed.budget.usedTokens).toBe(0);
  });

  test("ConversationContextResponse rejects unknown keys inside nested budget", () => {
    expect(() => ConversationContextResponseSchema.parse({
      conversationId: conv.id,
      summary: "",
      summarizedThroughMessageId: null,
      rawItemCount: 0,
      updatedAt: null,
      budget: { windowTokens: 0, ratio: 0.5, usedTokens: 0, budgetTokens: 0, extra: 1 },
      skillIndex: [],
      retainedTurns: { count: 0 },
    })).toThrow();
  });

  test("PostMessageRequest requires non-empty input", () => {
    expect(PostMessageRequestSchema.parse({ input: "hi" }).input).toBe("hi");
    expect(() => PostMessageRequestSchema.parse({ input: "" })).toThrow();
  });

  test("PostMessageRequest accepts up to 10 attachment ids", () => {
    const attachmentIds = Array.from({ length: 10 }, (_, i) => `att-${i}`);
    expect(PostMessageRequestSchema.parse({ input: "hi", attachmentIds }).attachmentIds).toEqual(
      attachmentIds,
    );
    expect(() =>
      PostMessageRequestSchema.parse({
        input: "hi",
        attachmentIds: Array.from({ length: 11 }, (_, i) => `att-${i}`),
      }),
    ).toThrow();
  });
});

describe("OQ-2 B-2.1: pinned/archived + ConversationListItemSchema (TDD)", () => {
  const baseConv = {
    id: "c-01",
    agentId: "agent-1",
    title: "Test",
    permissionMode: "default",
    workingDirectory: null,
    modelRef: null,
    createdAt: "2026-05-19T00:00:00.000Z",
    updatedAt: "2026-05-19T00:00:00.000Z",
  };

  test("(i) ConversationSchema rejects object missing pinned field", () => {
    // pinned is required (non-optional); omitting it should throw
    expect(() => ConversationSchema.parse(baseConv)).toThrow();
  });

  test("(i) ConversationSchema rejects object missing archived field", () => {
    // archived is required (non-optional); omitting it should throw
    expect(() => ConversationSchema.parse({ ...baseConv, pinned: false })).toThrow();
  });

  test("(i) ConversationSchema accepts object with pinned and archived", () => {
    const result = ConversationSchema.parse({ ...baseConv, pinned: false, archived: false });
    expect(result.pinned).toBe(false);
    expect(result.archived).toBe(false);
  });

  test("(i) ConversationSchema rejects object missing modelRef (ADR-0008)", () => {
    // modelRef is required (non-optional, nullable) — omitting it should throw.
    expect(() =>
      ConversationSchema.parse({
        id: "c-01",
        agentId: "agent-1",
        title: "Test",
        permissionMode: "default",
        workingDirectory: null,
        pinned: false,
        archived: false,
        createdAt: "2026-05-19T00:00:00.000Z",
        updatedAt: "2026-05-19T00:00:00.000Z",
      }),
    ).toThrow();
  });

  test("(ii) UpdateConversationRequestSchema accepts modelRef set and clear (ADR-0008)", () => {
    expect(UpdateConversationRequestSchema.parse({ modelRef: "openai/gpt-5.4" }).modelRef).toBe(
      "openai/gpt-5.4",
    );
    expect(UpdateConversationRequestSchema.parse({ modelRef: null }).modelRef).toBeNull();
  });

  test("(ii) UpdateConversationRequestSchema accepts {pinned:true} alone", () => {
    const r = UpdateConversationRequestSchema.parse({ pinned: true });
    expect(r.pinned).toBe(true);
  });

  test("(ii) UpdateConversationRequestSchema accepts {archived:false} alone", () => {
    const r = UpdateConversationRequestSchema.parse({ archived: false });
    expect(r.archived).toBe(false);
  });

  test("(ii) UpdateConversationRequestSchema still rejects empty object", () => {
    expect(() => UpdateConversationRequestSchema.parse({})).toThrow();
  });

  test("(iii) ConversationListItemSchema requires messageCount, wordCount, preview", () => {
    const convWithFlags = { ...baseConv, pinned: false, archived: false };
    // missing all three aggregate fields -> should throw
    expect(() => ConversationListItemSchema.parse(convWithFlags)).toThrow();

    // with all three -> should parse
    const result = ConversationListItemSchema.parse({
      ...convWithFlags,
      messageCount: 5,
      wordCount: 120,
      preview: "Hello world",
    });
    expect(result.messageCount).toBe(5);
    expect(result.wordCount).toBe(120);
    expect(result.preview).toBe("Hello world");
  });

  test("(iii) ConversationListItemSchema rejects negative messageCount", () => {
    const convWithFlags = { ...baseConv, pinned: false, archived: false };
    expect(() =>
      ConversationListItemSchema.parse({
        ...convWithFlags,
        messageCount: -1,
        wordCount: 0,
        preview: "",
      }),
    ).toThrow();
  });

  test("ConversationListResponseSchema.items uses ConversationListItemSchema (rejects plain ConversationSchema items)", () => {
    // A list item lacking aggregate fields should be rejected by the list response
    expect(() =>
      ConversationListResponseSchema.parse({
        items: [{ ...baseConv, pinned: false, archived: false }],
      }),
    ).toThrow();

    // A valid list item should parse
    const result = ConversationListResponseSchema.parse({
      items: [
        {
          ...baseConv,
          pinned: false,
          archived: false,
          messageCount: 3,
          wordCount: 42,
          preview: "preview text",
        },
      ],
    });
    expect(result.items[0]?.messageCount).toBe(3);
  });
});
