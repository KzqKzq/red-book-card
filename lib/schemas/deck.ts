import { z } from "zod";

export const platformSchema = z.enum(["xiaohongshu", "wechat"]);
export const styleSchema = z.enum([
  "editorial",
  "bold",
  "soft",
  "minimal",
]);

export const cardBlockSchema = z.object({
  kind: z.enum(["paragraph", "bullets", "steps", "quote", "compare"]),
  title: z.string().optional(),
  body: z.string().optional(),
  items: z.array(z.string()).optional(),
  quote: z.string().optional(),
  leftLabel: z.string().optional(),
  leftValue: z.string().optional(),
  rightLabel: z.string().optional(),
  rightValue: z.string().optional(),
});

export const cardSchema = z.object({
  id: z.string(),
  type: z.enum(["cover", "list", "steps", "quote", "compare", "summary"]),
  eyebrow: z.string().optional(),
  title: z.string(),
  summary: z.string().optional(),
  accent: z.string().optional(),
  blocks: z.array(cardBlockSchema).default([]),
});

export const deckSchema = z.object({
  topic: z.string(),
  audience: z.string(),
  platform: platformSchema,
  style: styleSchema,
  title: z.string(),
  subtitle: z.string(),
  palette: z.object({
    background: z.string(),
    card: z.string(),
    accent: z.string(),
    secondary: z.string(),
    ink: z.string(),
  }),
  cards: z.array(cardSchema).min(3).max(8),
});

export const generateDeckRequestSchema = z.object({
  prompt: z.string().trim().min(1).max(4000),
  platform: platformSchema.default("xiaohongshu"),
  style: styleSchema.default("editorial"),
  pageCount: z.number().int().min(3).max(8).default(5),
});

export type Platform = z.infer<typeof platformSchema>;
export type CardBlock = z.infer<typeof cardBlockSchema>;
export type CardDraft = z.infer<typeof cardSchema>;
export type DeckDraft = z.infer<typeof deckSchema>;
export type StyleKey = z.infer<typeof styleSchema>;
export type GenerateDeckRequest = z.infer<typeof generateDeckRequestSchema>;
