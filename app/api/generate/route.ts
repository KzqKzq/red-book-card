import { openai } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateObject, generateText } from "ai";
import { NextResponse } from "next/server";
import { z } from "zod";

import { createMockDeck } from "@/features/workspace/lib/mock-deck";
import {
  cardSchema,
  deckSchema,
  generateDeckRequestSchema,
  type CardBlock,
  type CardDraft,
  type DeckDraft,
  type GenerateDeckRequest,
  type StyleKey,
} from "@/lib/schemas/deck";

const LOCAL_PROVIDER_NAME = "local-vlm";
const LOCAL_MODEL_TIMEOUT_MS = 12_000;

const validCardTypes = new Set(cardSchema.shape.type.options);
const validStyles = new Set<StyleKey>(["editorial", "bold", "soft", "minimal"]);

const placeKeywords = [
  "推荐",
  "地方",
  "地点",
  "去处",
  "路线",
  "徒步",
  "骑行",
  "露营",
  "爬山",
  "周边",
  "近郊",
  "打卡",
  "景点",
];

const localCardCandidateSchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  type: z.string().optional(),
  title: z.string().optional(),
  summary: z.string().optional(),
  description: z.string().optional(),
  accent: z.string().optional(),
  eyebrow: z.string().optional(),
  body: z.string().optional(),
  bullets: z.array(z.string()).optional(),
  items: z.array(z.string()).optional(),
  steps: z.array(z.string()).optional(),
  quote: z.string().optional(),
  leftLabel: z.string().optional(),
  leftValue: z.string().optional(),
  rightLabel: z.string().optional(),
  rightValue: z.string().optional(),
});

const localDeckCandidateSchema = z.object({
  topic: z.string().optional(),
  audience: z.string().optional(),
  platform: z.string().optional(),
  style: z.string().optional(),
  title: z.string().optional(),
  subtitle: z.string().optional(),
  palette: z
    .object({
      background: z.string().optional(),
      card: z.string().optional(),
      accent: z.string().optional(),
      secondary: z.string().optional(),
      ink: z.string().optional(),
    })
    .optional(),
  cards: z.array(localCardCandidateSchema).optional(),
});

const isPlaceRecommendationPrompt = (prompt: string) =>
  placeKeywords.some((keyword) => prompt.includes(keyword));

const withTimeout = async <T,>(
  task: Promise<T>,
  timeoutMs: number,
  message: string
) =>
  await Promise.race<T>([
    task,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(message)), timeoutMs);
    }),
  ]);

const extractJsonObject = (text: string) => {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("本地模型没有返回可解析的 JSON。");
  }

  return JSON.parse(text.slice(start, end + 1));
};

const normalizeBlockList = (
  rawCard: z.infer<typeof localCardCandidateSchema>,
  fallbackSummary?: string
): CardBlock[] => {
  if (rawCard.steps?.length) {
    return [{ kind: "steps", items: rawCard.steps }];
  }

  if (rawCard.bullets?.length) {
    return [{ kind: "bullets", items: rawCard.bullets }];
  }

  if (rawCard.items?.length) {
    return [{ kind: "bullets", items: rawCard.items }];
  }

  if (rawCard.quote) {
    return [{ kind: "quote", quote: rawCard.quote }];
  }

  if (
    rawCard.leftLabel &&
    rawCard.leftValue &&
    rawCard.rightLabel &&
    rawCard.rightValue
  ) {
    return [
      {
        kind: "compare",
        leftLabel: rawCard.leftLabel,
        leftValue: rawCard.leftValue,
        rightLabel: rawCard.rightLabel,
        rightValue: rawCard.rightValue,
      },
    ];
  }

  const body = rawCard.body ?? rawCard.description ?? fallbackSummary;

  if (body) {
    return [{ kind: "paragraph", body }];
  }

  return [{ kind: "paragraph", body: "这一页还可以继续补充细节说明。" }];
};

const normalizeCardType = (
  rawCard: z.infer<typeof localCardCandidateSchema>,
  index: number,
  total: number
): CardDraft["type"] => {
  if (rawCard.type && validCardTypes.has(rawCard.type as CardDraft["type"])) {
    return rawCard.type as CardDraft["type"];
  }

  if (rawCard.quote) {
    return "quote";
  }

  if (rawCard.steps?.length) {
    return "steps";
  }

  if (
    rawCard.leftLabel &&
    rawCard.leftValue &&
    rawCard.rightLabel &&
    rawCard.rightValue
  ) {
    return "compare";
  }

  if (index === 0) {
    return "cover";
  }

  if (index === total - 1) {
    return "summary";
  }

  return "list";
};

const createRecommendationCardsFromList = (
  listItems: string[],
  pageCount: number
): CardDraft[] => {
  const detailItems = listItems.slice(0, Math.max(2, pageCount - 2));

  return detailItems.map((item) => ({
    id: crypto.randomUUID(),
    type: "list",
    eyebrow: "地点推荐",
    title: item.replace(/^\d+[.\s、-]*/, "").trim(),
    summary: "适合当天往返，可继续补充路线、时间和避坑信息。",
    accent: "单点介绍",
    blocks: [
      {
        kind: "bullets",
        items: [
          "亮点：适合做成单独推荐页",
          "路线：建议补充起点、步行距离和返程方式",
          "难度：轻量徒步优先，信息尽量写具体",
          "提醒：结合天气和出发时段补充建议",
        ],
      },
    ],
  }));
};

const normalizeRecommendationDeckCards = (
  cards: CardDraft[],
  pageCount: number
) => {
  if (cards.length === 0) {
    return cards;
  }

  const listCard = cards.find(
    (card) =>
      card.type === "list" &&
      card.blocks.some(
        (block) => block.kind === "bullets" && (block.items?.length ?? 0) >= 3
      )
  );

  if (!listCard) {
    return cards;
  }

  const listBlock = listCard.blocks.find(
    (block) => block.kind === "bullets" && (block.items?.length ?? 0) >= 3
  );

  const listItems = listBlock?.kind === "bullets" ? listBlock.items ?? [] : [];

  if (listItems.length < 3) {
    return cards;
  }

  const cover = cards[0];
  const summary = cards.find((card, index) => index > 0 && card.type === "summary");
  const detailCards = cards.filter(
    (card) => card !== cover && card !== summary && card !== listCard
  );

  if (detailCards.length >= Math.max(2, pageCount - 2)) {
    return cards;
  }

  const generatedDetails = createRecommendationCardsFromList(listItems, pageCount);
  const nextCards = [cover, ...generatedDetails, ...(summary ? [summary] : [])].slice(
    0,
    pageCount
  );

  return nextCards.map((card, index) => {
    if (index === 0) {
      return { ...card, type: "cover" as const };
    }

    if (summary && index === nextCards.length - 1) {
      return { ...card, type: "summary" as const };
    }

    return { ...card, type: "list" as const };
  });
};

const normalizeLocalDeck = (
  input: GenerateDeckRequest,
  rawText: string
): DeckDraft => {
  const fallback = createMockDeck(input);
  const parsed = localDeckCandidateSchema.parse(extractJsonObject(rawText));
  const rawCards = parsed.cards?.slice(0, input.pageCount) ?? [];

  const cards =
    rawCards.length > 0
      ? rawCards.map((rawCard, index) => {
          const fallbackCard = fallback.cards[index] ?? fallback.cards.at(-1);
          const type = normalizeCardType(rawCard, index, rawCards.length);
          const summary =
            rawCard.summary ?? rawCard.description ?? fallbackCard?.summary;

          return {
            id:
              typeof rawCard.id === "string"
                ? rawCard.id
                : crypto.randomUUID(),
            type,
            eyebrow: rawCard.eyebrow ?? fallbackCard?.eyebrow,
            title: rawCard.title ?? fallbackCard?.title ?? `卡片 ${index + 1}`,
            summary,
            accent: rawCard.accent ?? fallbackCard?.accent,
            blocks: normalizeBlockList(rawCard, summary),
          };
        })
      : fallback.cards;

  const normalizedCards = isPlaceRecommendationPrompt(input.prompt)
    ? normalizeRecommendationDeckCards(cards, input.pageCount)
    : cards;

  const normalizedStyle = validStyles.has(parsed.style as StyleKey)
    ? (parsed.style as StyleKey)
    : input.style;

  return deckSchema.parse({
    topic: parsed.topic ?? fallback.topic,
    audience: parsed.audience ?? fallback.audience,
    platform:
      parsed.platform === "wechat" || parsed.platform === "xiaohongshu"
        ? parsed.platform
        : input.platform,
    style: normalizedStyle,
    title: parsed.title ?? fallback.title,
    subtitle: parsed.subtitle ?? fallback.subtitle,
    palette: {
      background: parsed.palette?.background ?? fallback.palette.background,
      card: parsed.palette?.card ?? fallback.palette.card,
      accent: parsed.palette?.accent ?? fallback.palette.accent,
      secondary: parsed.palette?.secondary ?? fallback.palette.secondary,
      ink: parsed.palette?.ink ?? fallback.palette.ink,
    },
    cards: normalizedCards,
  });
};

const getValidationErrorMessage = (error: z.ZodError) => {
  const fieldErrors = error.flatten().fieldErrors as { prompt?: string[] };
  const promptErrors = fieldErrors.prompt ?? [];
  return (
    promptErrors[0] ?? "请求参数不正确，请检查主题、平台、风格和页数。"
  );
};

const getOpenAIModelConfig = () => {
  const openaiApiKey = process.env.OPENAI_API_KEY?.trim();
  const openaiModel = process.env.OPENAI_MODEL?.trim() || "gpt-4.1-mini";

  if (!openaiApiKey) {
    return null;
  }

  return {
    assistantMessage: `已通过 OpenAI 模型 ${openaiModel} 生成卡片草稿。`,
    model: openai(openaiModel),
  };
};

const getLocalModelConfig = () => {
  const localApiKey = process.env.LOCAL_VLM_API_KEY?.trim();
  const localBaseUrl = process.env.LOCAL_VLM_BASE_URL?.trim();
  const localModel = process.env.LOCAL_VLM_MODEL?.trim();

  if (!localApiKey || !localBaseUrl || !localModel) {
    return null;
  }

  const provider = createOpenAICompatible({
    apiKey: localApiKey,
    baseURL: localBaseUrl,
    name: LOCAL_PROVIDER_NAME,
  });

  return {
    assistantMessage: `已通过本地模型 ${localModel} 生成卡片草稿。`,
    model: provider(localModel),
  };
};

const getStructureInstruction = (input: GenerateDeckRequest) => {
  if (!isPlaceRecommendationPrompt(input.prompt)) {
    return [
      "Use the most suitable deck structure for the topic.",
      "Keep every card focused on one main idea.",
    ].join(" ");
  }

  return [
    "This is a place recommendation deck.",
    "The structure must be: 1 cover card, then one place per card, then an optional summary card.",
    "Do not create a single list card that contains all places together.",
    "Each place card must introduce one place only.",
    "Each place card should include practical details such as highlights, route, duration, difficulty, best time and tips when relevant.",
    `Try to generate ${Math.max(2, input.pageCount - 2)} distinct places if possible.`,
  ].join(" ");
};

const buildLocalPrompt = (input: GenerateDeckRequest) =>
  [
    "Return a JSON object with these keys only:",
    "topic, audience, platform, style, title, subtitle, palette, cards",
    "palette = { background, card, accent, secondary, ink }",
    "cards = array of objects with keys:",
    "id, type, eyebrow, title, summary, accent, body, bullets, items, steps, quote, leftLabel, leftValue, rightLabel, rightValue",
    `topic: ${input.prompt}`,
    `platform: ${input.platform}`,
    `style: ${input.style}`,
    `pageCount: ${input.pageCount}`,
    "Allowed card types: cover, list, steps, quote, compare, summary",
    "Use detailed but mobile-friendly Simplified Chinese copy.",
    "For place recommendation topics, every place should be its own card.",
  ].join("\n");

const generateWithLocalModel = async (input: GenerateDeckRequest) => {
  const localConfig = getLocalModelConfig();

  if (!localConfig) {
    return null;
  }

  const result = await withTimeout(
    generateText({
      model: localConfig.model,
      system: [
        "You are an editor for social-share info cards.",
        "Return JSON only. Do not use markdown fences.",
        "All copy inside JSON must be Simplified Chinese.",
        "Create 3-8 mobile-friendly cards for Xiaohongshu or WeChat.",
        getStructureInstruction(input),
      ].join(" "),
      prompt: buildLocalPrompt(input),
      temperature: 0.3,
    }),
    LOCAL_MODEL_TIMEOUT_MS,
    `Local model timed out after ${LOCAL_MODEL_TIMEOUT_MS}ms`
  );

  return {
    assistantMessage: localConfig.assistantMessage,
    deck: normalizeLocalDeck(input, result.text),
  };
};

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsedInput = generateDeckRequestSchema.safeParse(json);

    if (!parsedInput.success) {
      return NextResponse.json(
        {
          error: getValidationErrorMessage(parsedInput.error),
          details: parsedInput.error.flatten(),
        },
        { status: 400 }
      );
    }

    const input = parsedInput.data;

    try {
      const localResult = await generateWithLocalModel(input);

      if (localResult) {
        return NextResponse.json({
          assistantMessage:
            localResult.assistantMessage +
            " 现在可以继续修改文案、保存项目或直接导出。",
          deck: localResult.deck,
        });
      }
    } catch (localError) {
      console.error("Local VLM generation failed:", localError);
    }

    const openaiConfig = getOpenAIModelConfig();

    if (openaiConfig) {
      const result = await generateObject({
        model: openaiConfig.model,
        output: "object",
        schema: deckSchema,
        system: [
          "你是一个社交分享卡片编辑器，不是聊天助手。",
          "输出必须是结构化 JSON，不能输出额外解释。",
          "文案必须使用简体中文。",
          "卡片适合移动端阅读。",
          getStructureInstruction(input),
        ].join(" "),
        prompt: [
          `主题: ${input.prompt}`,
          `平台: ${input.platform}`,
          `风格: ${input.style}`,
          `页数: ${input.pageCount}`,
          "请生成一组可分享的卡片草稿，并返回完整的 deck 数据。",
        ].join("\n"),
      });

      return NextResponse.json({
        assistantMessage:
          openaiConfig.assistantMessage +
          " 现在可以继续修改文案、保存项目或直接导出。",
        deck: result.object,
      });
    }

    const deck = createMockDeck(input);

    return NextResponse.json({
      assistantMessage: "当前未检测到可用模型，已返回本地生成的结构化卡片草稿。",
      deck,
    });
  } catch (error) {
    console.error("Generate route failed:", error);

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "请求格式不正确，或模型生成失败。",
      },
      { status: 400 }
    );
  }
}
