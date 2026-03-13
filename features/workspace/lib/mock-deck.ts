import type {
  CardDraft,
  DeckDraft,
  GenerateDeckRequest,
  Platform,
  StyleKey,
} from "@/lib/schemas/deck";

const palettes: Record<StyleKey, DeckDraft["palette"]> = {
  editorial: {
    background: "#f5efe6",
    card: "#fffaf3",
    accent: "#b63a2b",
    secondary: "#d9b87d",
    ink: "#1d1a17",
  },
  bold: {
    background: "#f4e8dd",
    card: "#fff7f0",
    accent: "#d02f1b",
    secondary: "#111111",
    ink: "#14110f",
  },
  soft: {
    background: "#f7f1eb",
    card: "#fffdf8",
    accent: "#c16c5b",
    secondary: "#bca08a",
    ink: "#2c241f",
  },
  minimal: {
    background: "#f3f2ee",
    card: "#ffffff",
    accent: "#8a3d2d",
    secondary: "#c8b79d",
    ink: "#171412",
  },
};

const recommendationKeywords = [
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

const createCardId = (title: string, index: number) =>
  `card-${index + 1}-${title.replace(/\s+/g, "-").slice(0, 24)}`;

const createCard = (card: Omit<CardDraft, "id">, index: number): CardDraft => ({
  id: createCardId(card.title, index),
  ...card,
});

const compactTopic = (prompt: string) =>
  prompt
    .replace(/[。！？,.!?\n]/g, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 10)
    .join("");

const platformHint = (platform: Platform) =>
  platform === "xiaohongshu" ? "适合小红书轮播发布" : "适合微信聊天和朋友圈分享";

const isPlaceRecommendationPrompt = (prompt: string) =>
  recommendationKeywords.some((keyword) => prompt.includes(keyword));

const createGenericDeck = (
  title: string,
  input: GenerateDeckRequest,
  palette: DeckDraft["palette"]
): DeckDraft => {
  const cards: CardDraft[] = [
    createCard(
      {
        type: "cover",
        eyebrow: "AI Cover Direction",
        title: `${title}信息卡片`,
        summary: `${platformHint(input.platform)}，采用 ${input.style} 风格骨架与高转发文案。`,
        accent: "封面页",
        blocks: [
          {
            kind: "paragraph",
            body: "先用一句话说清主题、收益和受众，再进入正文。",
          },
        ],
      },
      0
    ),
    createCard(
      {
        type: "list",
        eyebrow: "关键结构",
        title: "先把最重要的结论放前面",
        summary: "信息卡更适合先结论、后解释，减少理解成本。",
        accent: "结构建议",
        blocks: [
          {
            kind: "bullets",
            items: [
              "首页先说明能帮用户解决什么问题",
              "正文页每页只放一个重点",
              "结尾页给出总结、提醒或行动建议",
            ],
          },
        ],
      },
      1
    ),
    createCard(
      {
        type: "steps",
        eyebrow: "生成流程",
        title: "从一句话需求到多页成稿",
        summary: "把 AI 生成锁在结构化输出里，结果会更稳定。",
        accent: "工作流",
        blocks: [
          {
            kind: "steps",
            items: [
              `解析主题：${title}`,
              "生成封面 hook、分页标题和每页主信息",
              "映射到统一视觉模板与重点标签",
              "允许局部重写后再一键导出图片",
            ],
          },
        ],
      },
      2
    ),
    createCard(
      {
        type: "summary",
        eyebrow: "导出页",
        title: "给出可以直接发出去的成品",
        summary: "默认适配 1080x1440 竖版，便于小红书和微信复用。",
        accent: "收尾页",
        blocks: [
          {
            kind: "bullets",
            items: [
              "统一字体、间距和换行规则",
              "支持多页批量导出 PNG",
              "后续可扩展来源引用和数据可视化",
            ],
          },
        ],
      },
      3
    ),
  ];

  return {
    topic: title,
    audience: "内容创作者、运营和需要快速出图的普通用户",
    platform: input.platform,
    style: input.style,
    title: `${title}卡片方案`,
    subtitle: `围绕“${title}”生成 ${input.pageCount} 页以内的可分享卡片草稿。`,
    palette,
    cards: cards.slice(0, input.pageCount),
  };
};

const createPlaceRecommendationDeck = (
  title: string,
  input: GenerateDeckRequest,
  palette: DeckDraft["palette"]
): DeckDraft => {
  const places = [
    {
      name: "余杭径山",
      summary: "竹林和茶山结合，适合半天到一天的轻徒步。",
      bullets: ["车程约 1 小时", "难度低到中等", "适合拍晨雾和茶山层次"],
    },
    {
      name: "富阳黄公望",
      summary: "离主城不算远，江边与山线结合，节奏轻松。",
      bullets: ["适合周末半日出行", "步道清晰，适合新手", "适合日落前后拍照"],
    },
    {
      name: "临安太湖源",
      summary: "溪水感强，夏秋体验更舒服，适合避开市区闷热。",
      bullets: ["适合当天往返", "有树荫，体感较凉", "建议穿防滑鞋"],
    },
    {
      name: "桐庐大奇山",
      summary: "山水兼备，画面感好，适合轻装慢走。",
      bullets: ["步道成熟", "出片率高", "周末尽量早到避开人流"],
    },
    {
      name: "建德大慈岩",
      summary: "视野开阔，悬空感强，适合想要一点刺激但不想太累的人。",
      bullets: ["适合晴天出行", "台阶较多", "恐高用户提前评估"],
    },
    {
      name: "安吉小杭坑",
      summary: "山谷和溪流体验完整，适合露营和轻徒步结合。",
      bullets: ["适合晴天和初秋", "更适合自驾", "建议准备补给和驱蚊"],
    },
  ];

  const detailCount = Math.max(2, input.pageCount - 2);
  const chosenPlaces = places.slice(0, detailCount);

  const cards: CardDraft[] = [
    createCard(
      {
        type: "cover",
        eyebrow: "近郊推荐",
        title: title.length > 16 ? `${title.slice(0, 16)}...` : title,
        summary: `${chosenPlaces.length} 个适合当天往返的推荐地点，每页只介绍一个地方。`,
        accent: "封面页",
        blocks: [
          {
            kind: "paragraph",
            body: "这组卡片按“一个地点一页”展开，方便直接滑读和分享。",
          },
        ],
      },
      0
    ),
    ...chosenPlaces.map((place, index) =>
      createCard(
        {
          type: "list",
          eyebrow: "地点推荐",
          title: place.name,
          summary: place.summary,
          accent: "单点介绍",
          blocks: [
            {
              kind: "bullets",
              items: [
                `亮点：${place.summary}`,
                ...place.bullets,
                "建议：晴天优先，尽量避开中午高温时段",
              ],
            },
          ],
        },
        index + 1
      )
    ),
    createCard(
      {
        type: "summary",
        eyebrow: "收尾建议",
        title: "怎么选最适合你的那一个",
        summary: "按距离、难度和出片需求快速做选择。",
        accent: "总结页",
        blocks: [
          {
            kind: "bullets",
            items: [
              "想轻松好走：优先看步道成熟、难度低的地点",
              "想拍照出片：优先看视野和光线条件更好的地点",
              "想避开人群：尽量选更远一点并且早点出发",
            ],
          },
        ],
      },
      chosenPlaces.length + 1
    ),
  ];

  return {
    topic: title,
    audience: "城市青年、周末出游党、轻徒步和拍照用户",
    platform: input.platform,
    style: input.style,
    title: `${title}推荐`,
    subtitle: `${chosenPlaces.length} 个近郊推荐地点，每个地点单独一页，便于直接分享。`,
    palette,
    cards: cards.slice(0, input.pageCount),
  };
};

export const createMockDeck = (input: GenerateDeckRequest): DeckDraft => {
  const title = compactTopic(input.prompt);
  const palette = palettes[input.style];

  if (isPlaceRecommendationPrompt(input.prompt)) {
    return createPlaceRecommendationDeck(title, input, palette);
  }

  return createGenericDeck(title, input, palette);
};

export const createStarterDeck = (): DeckDraft =>
  createMockDeck({
    prompt: "推荐几条适合杭州近郊当天往返的轻徒步地点，每个地方单独做一页卡片",
    platform: "xiaohongshu",
    style: "editorial",
    pageCount: 5,
  });
