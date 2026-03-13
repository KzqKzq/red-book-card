"use client";

import type { ChatStatus, UIMessage } from "ai";
import {
  ArrowRightIcon,
  DownloadIcon,
  PencilLineIcon,
  SaveIcon,
  Settings2Icon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";
import { startTransition, useEffect, useMemo, useRef, useState } from "react";

import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  PromptInputSelect,
  PromptInputSelectContent,
  PromptInputSelectItem,
  PromptInputSelectTrigger,
  PromptInputSelectValue,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CardPreview } from "@/features/workspace/components/card-preview";
import {
  exportCardNodeToPng,
  exportCardNodesToPng,
} from "@/features/workspace/lib/export-cards";
import { createStarterDeck } from "@/features/workspace/lib/mock-deck";
import {
  deleteStoredProject,
  listStoredProjects,
  type StoredWorkspaceProject,
  upsertStoredProject,
} from "@/features/workspace/lib/project-storage";
import type {
  CardBlock,
  CardDraft,
  DeckDraft,
  GenerateDeckRequest,
  Platform,
  StyleKey,
} from "@/lib/schemas/deck";
import { cn } from "@/lib/utils";

const suggestionPrompts = [
  "做一组小红书风格的秋季护肤避坑卡片",
  "帮我生成适合微信分享的 AI 工具清单信息卡",
  "做一套关于副业起步方法的轮播卡片",
];

const styleLabels: Record<StyleKey, string> = {
  editorial: "杂志感",
  bold: "高对比",
  soft: "柔和感",
  minimal: "极简感",
};

const platformLabels: Record<Platform, string> = {
  xiaohongshu: "小红书",
  wechat: "微信",
};

const blockKindLabels: Record<CardBlock["kind"], string> = {
  paragraph: "正文",
  bullets: "要点",
  steps: "步骤",
  quote: "引用",
  compare: "对比",
};

const createTextMessage = (
  role: UIMessage["role"],
  text: string,
  id = `message-${role}-${crypto.randomUUID()}`
): UIMessage => ({
  id,
  role,
  parts: [{ type: "text", text }],
});

const formatSavedTime = (iso: string) =>
  new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    month: "numeric",
    day: "numeric",
  }).format(new Date(iso));

const getMessageText = (message: UIMessage) =>
  message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n");

const linesToItems = (value: string) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

export function WorkspacePage() {
  const starterDeck = useMemo(() => createStarterDeck(), []);
  const exportNodesRef = useRef<Record<string, HTMLDivElement | null>>({});

  const [platform, setPlatform] = useState<Platform>("xiaohongshu");
  const [style, setStyle] = useState<StyleKey>("editorial");
  const [pageCount, setPageCount] = useState(5);
  const [status, setStatus] = useState<ChatStatus>("ready");
  const [promptInput, setPromptInput] = useState("");
  const [messages, setMessages] = useState<UIMessage[]>([
    createTextMessage(
      "assistant",
      "输入一个主题，我会先拆内容结构，再生成适合小红书或微信分享的多页卡片草稿。",
      "message-initial-assistant"
    ),
  ]);
  const [deck, setDeck] = useState<DeckDraft>(starterDeck);
  const [selectedCardId, setSelectedCardId] = useState(
    starterDeck.cards[0]?.id ?? ""
  );
  const [error, setError] = useState<string | null>(null);
  const [savedProjects, setSavedProjects] = useState<StoredWorkspaceProject[]>(
    []
  );
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<"current" | "all" | null>(
    null
  );
  const [isDeckEditorOpen, setIsDeckEditorOpen] = useState(false);
  const [isCardEditorOpen, setIsCardEditorOpen] = useState(false);

  useEffect(() => {
    setSavedProjects(listStoredProjects());
  }, []);

  const selectedCard =
    useMemo(
      () => deck.cards.find((card) => card.id === selectedCardId) ?? deck.cards[0],
      [deck.cards, selectedCardId]
    ) ?? deck.cards[0];

  const selectedCardIndex = selectedCard
    ? deck.cards.findIndex((card) => card.id === selectedCard.id)
    : -1;

  const latestPrompt = useMemo(() => {
    const lastUserMessage = [...messages]
      .reverse()
      .find((message) => message.role === "user");

    return lastUserMessage ? getMessageText(lastUserMessage) : deck.topic;
  }, [deck.topic, messages]);

  const setExportNode = (cardId: string) => (node: HTMLDivElement | null) => {
    exportNodesRef.current[cardId] = node;
  };

  const markDirty = () => {
    if (currentProjectId) {
      setSaveMessage("当前内容已修改，记得重新保存");
    }
  };

  const updateDeckField = (
    field: "title" | "subtitle" | "audience",
    value: string
  ) => {
    setDeck((current) => ({
      ...current,
      [field]: value,
    }));
    markDirty();
  };

  const updateSelectedCard = (updater: (card: CardDraft) => CardDraft) => {
    setDeck((current) => ({
      ...current,
      cards: current.cards.map((card) =>
        card.id === selectedCardId ? updater(card) : card
      ),
    }));
    markDirty();
  };

  const updateSelectedCardField = (
    field: "eyebrow" | "title" | "summary" | "accent",
    value: string
  ) => {
    updateSelectedCard((card) => ({
      ...card,
      [field]: value,
    }));
  };

  const updateSelectedCardBlock = (
    blockIndex: number,
    updater: (block: CardBlock) => CardBlock
  ) => {
    updateSelectedCard((card) => ({
      ...card,
      blocks: card.blocks.map((block, index) =>
        index === blockIndex ? updater(block) : block
      ),
    }));
  };

  const handleGenerate = async ({ text }: { text: string; files: unknown[] }) => {
    const prompt = (text || promptInput).trim();
    if (!prompt) {
      setError("先输入一个主题再生成。");
      return;
    }

    const requestPayload: GenerateDeckRequest = {
      prompt,
      platform,
      style,
      pageCount,
    };

    setError(null);
    setSaveMessage(null);
    setStatus("submitted");
    setPromptInput("");
    setMessages((current) => [...current, createTextMessage("user", prompt)]);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 20000);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestPayload),
        signal: controller.signal,
      });

      const payload = (await response.json()) as {
        assistantMessage?: string;
        deck?: DeckDraft;
        error?: string;
      };

      if (!response.ok || !payload.deck) {
        throw new Error(payload.error ?? "生成失败，请稍后重试。");
      }

      const nextDeck = payload.deck;

      startTransition(() => {
        setDeck(nextDeck);
        setSelectedCardId(nextDeck.cards[0]?.id ?? "");
      });

      setMessages((current) => [
        ...current,
        createTextMessage(
          "assistant",
          payload.assistantMessage ??
            "已生成新的卡片草稿，你可以继续切换风格、编辑内容或直接导出。"
        ),
      ]);
      setStatus("ready");
    } catch (generationError) {
      const message =
        generationError instanceof Error
          ? generationError.name === "AbortError"
            ? "生成超时了，请重试一次，或先减少页数。"
            : generationError.message
          : "生成失败，请稍后重试。";

      setError(message);
      setMessages((current) => [
        ...current,
        createTextMessage("assistant", `生成中断：${message}`),
      ]);
      setStatus("error");
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const handleSaveProject = () => {
    const now = new Date().toISOString();
    const projectId = currentProjectId ?? crypto.randomUUID();
    const existingProject = savedProjects.find((project) => project.id === projectId);

    const nextProject: StoredWorkspaceProject = {
      id: projectId,
      name: deck.title,
      createdAt: existingProject?.createdAt ?? now,
      updatedAt: now,
      platform,
      style,
      pageCount,
      deck,
      messages,
    };

    const nextProjects = upsertStoredProject(nextProject);
    setSavedProjects(nextProjects);
    setCurrentProjectId(projectId);
    setSaveMessage("已保存到本地项目列表");
  };

  const handleLoadProject = (project: StoredWorkspaceProject) => {
    setCurrentProjectId(project.id);
    setPlatform(project.platform);
    setStyle(project.style);
    setPageCount(project.pageCount);
    setDeck(project.deck);
    setMessages(project.messages);
    setSelectedCardId(project.deck.cards[0]?.id ?? "");
    setError(null);
    setSaveMessage(`已载入「${project.name}」`);
  };

  const handleDeleteProject = (projectId: string) => {
    const nextProjects = deleteStoredProject(projectId);
    setSavedProjects(nextProjects);

    if (currentProjectId === projectId) {
      setCurrentProjectId(null);
      setSaveMessage("已删除当前本地存档");
    }
  };

  const handleExportCurrent = async () => {
    if (!selectedCard) {
      return;
    }

    const node = exportNodesRef.current[selectedCard.id];
    if (!node) {
      setError("当前页导出节点还没准备好。");
      return;
    }

    setError(null);
    setIsExporting("current");

    try {
      await exportCardNodeToPng(
        node,
        `${deck.title}-${selectedCardIndex + 1}-${selectedCard.title}`
      );
    } catch {
      setError("导出当前页失败，请稍后重试。");
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportAll = async () => {
    const exportNodes = deck.cards
      .map((card, index) => {
        const node = exportNodesRef.current[card.id];
        if (!node) {
          return null;
        }

        return {
          node,
          filename: `${deck.title}-${index + 1}-${card.title}`,
        };
      })
      .filter((item): item is { node: HTMLDivElement; filename: string } => item !== null);

    if (exportNodes.length !== deck.cards.length) {
      setError("还有卡片没有完成渲染，稍后再试一次。");
      return;
    }

    setError(null);
    setIsExporting("all");

    try {
      await exportCardNodesToPng(exportNodes);
    } catch {
      setError("批量导出失败，请稍后重试。");
    } finally {
      setIsExporting(null);
    }
  };

  const openCardEditor = (cardId?: string) => {
    if (cardId) {
      setSelectedCardId(cardId);
    }
    setIsCardEditorOpen(true);
  };

  const selectedCardBlocks = selectedCard?.blocks ?? [];

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#f7f1e8_0%,#f4eee5_42%,#f8f3ec_100%)] text-foreground">
      <div className="mx-auto flex min-h-screen w-full max-w-[1800px] flex-col px-4 py-4 sm:px-6 lg:px-8">
        <header className="relative overflow-hidden rounded-[34px] border border-black/8 bg-[#1c1713] px-6 py-6 text-[#f7efe6] shadow-[0_24px_120px_rgba(44,24,16,0.18)] sm:px-8 lg:px-10">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.1),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(199,113,84,0.28),transparent_24%)]" />
          <div className="relative grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.85fr)] xl:items-end">
            <div className="max-w-4xl">
              <p className="text-[11px] uppercase tracking-[0.36em] text-[#d9b87d]">
                Red Book Gen / AI Share Cards
              </p>
              <h1 className="mt-4 max-w-4xl text-4xl leading-[0.95] font-semibold tracking-tight text-balance sm:text-5xl xl:text-[72px]">
                把一句需求
                <br />
                变成能直接分享的
                <br />
                信息卡片
              </h1>
              <p className="mt-4 max-w-3xl text-sm leading-7 text-[#f7efe6]/74 sm:text-base">
                先生成可分享的多页卡片，再决定是否细改。AI 负责拆结构、分页和视觉模板，
                你只需要选方向、检查内容、导出成图。
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
              <div className="rounded-[24px] border border-white/10 bg-white/6 p-4 backdrop-blur">
                <p className="text-[10px] uppercase tracking-[0.28em] text-[#d9b87d]">
                  Preview First
                </p>
                <p className="mt-2 text-sm leading-6 text-[#f7efe6]/80">
                  先看整组预览，再决定改哪一页。
                </p>
              </div>
              <div className="rounded-[24px] border border-white/10 bg-white/6 p-4 backdrop-blur">
                <p className="text-[10px] uppercase tracking-[0.28em] text-[#d9b87d]">
                  Edit in Modal
                </p>
                <p className="mt-2 text-sm leading-6 text-[#f7efe6]/80">
                  点击对应卡片，弹窗集中编辑，不挤占预览区。
                </p>
              </div>
              <div className="rounded-[24px] border border-white/10 bg-white/6 p-4 backdrop-blur">
                <p className="text-[10px] uppercase tracking-[0.28em] text-[#d9b87d]">
                  Export Ready
                </p>
                <p className="mt-2 text-sm leading-6 text-[#f7efe6]/80">
                  当前页或整组 PNG 都可以直接导出。
                </p>
              </div>
            </div>
          </div>
        </header>

        <section className="mt-5 grid flex-1 gap-5 xl:grid-cols-[400px_300px_minmax(0,1fr)]">
          <section className="flex min-h-[780px] flex-col overflow-hidden rounded-[32px] border border-black/8 bg-white/76 shadow-[0_18px_80px_rgba(32,20,12,0.08)] backdrop-blur">
            <div className="border-b border-black/6 px-5 py-5 sm:px-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.28em] text-[#9a5b49]">
                    Conversation
                  </p>
                  <h2 className="mt-1 text-2xl leading-none font-semibold text-[#1f1915]">
                    生成工作台
                  </h2>
                </div>
                <div className="rounded-full border border-black/8 bg-black/4 px-3 py-1 text-[11px] uppercase tracking-[0.24em] text-[#6d5c4f]">
                  {platformLabels[platform]} / {styleLabels[style]}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {suggestionPrompts.map((prompt) => (
                  <Button
                    className="rounded-full border border-black/8 bg-white/85 px-4 text-xs text-[#3b2f29] hover:bg-[#f7efe6]"
                    key={prompt}
                    onClick={() => void handleGenerate({ text: prompt, files: [] })}
                    variant="outline"
                  >
                    {prompt}
                  </Button>
                ))}
              </div>
            </div>

            <Conversation className="min-h-0 flex-1">
              <ConversationContent className="gap-6 px-5 py-5 sm:px-6">
                {messages.length === 0 ? (
                  <ConversationEmptyState
                    description="从主题、受众、风格或平台开始描述。"
                    icon={<SparklesIcon className="size-6" />}
                    title="还没有消息"
                  />
                ) : null}

                {messages.map((message) => {
                  const text = getMessageText(message);

                  return (
                    <Message from={message.role} key={message.id}>
                      <MessageContent
                        className={cn(
                          message.role === "assistant" &&
                            "rounded-[24px] border border-black/6 bg-[#fbf7f2] px-4 py-4 shadow-sm"
                        )}
                      >
                        {message.role === "assistant" ? (
                          <MessageResponse>{text}</MessageResponse>
                        ) : (
                          <p className="text-sm leading-7">{text}</p>
                        )}
                      </MessageContent>
                    </Message>
                  );
                })}
              </ConversationContent>
              <ConversationScrollButton />
            </Conversation>

            <div className="border-t border-black/6 px-4 py-4 sm:px-6">
              <PromptInput
                className="rounded-[28px] border border-black/8 bg-[#fffaf5] p-2 shadow-[0_10px_30px_rgba(32,20,12,0.06)]"
                onSubmit={handleGenerate}
              >
                <PromptInputBody>
                  <PromptInputTextarea
                    className="min-h-[120px] border-none bg-transparent px-4 py-4 text-[15px] leading-7 shadow-none focus-visible:ring-0"
                    onChange={(event) => setPromptInput(event.currentTarget.value)}
                    placeholder="例如：帮我做一组适合小红书发布的杭州春季近郊徒步卡片，每个推荐地点单独一页，强调轻量、可当天往返。"
                    value={promptInput}
                  />
                </PromptInputBody>
                <PromptInputFooter className="border-t border-black/6 px-2 pt-2">
                  <PromptInputTools>
                    <PromptInputSelect
                      onValueChange={(value) => setPlatform(value as Platform)}
                      value={platform}
                    >
                      <PromptInputSelectTrigger className="h-8 w-24 rounded-full border border-black/8 bg-white/70 px-3 text-xs text-[#4d3c33]">
                        <PromptInputSelectValue />
                      </PromptInputSelectTrigger>
                      <PromptInputSelectContent>
                        <PromptInputSelectItem value="xiaohongshu">
                          小红书
                        </PromptInputSelectItem>
                        <PromptInputSelectItem value="wechat">
                          微信
                        </PromptInputSelectItem>
                      </PromptInputSelectContent>
                    </PromptInputSelect>

                    <PromptInputSelect
                      onValueChange={(value) => setStyle(value as StyleKey)}
                      value={style}
                    >
                      <PromptInputSelectTrigger className="h-8 w-24 rounded-full border border-black/8 bg-white/70 px-3 text-xs text-[#4d3c33]">
                        <PromptInputSelectValue />
                      </PromptInputSelectTrigger>
                      <PromptInputSelectContent>
                        {Object.entries(styleLabels).map(([key, label]) => (
                          <PromptInputSelectItem key={key} value={key}>
                            {label}
                          </PromptInputSelectItem>
                        ))}
                      </PromptInputSelectContent>
                    </PromptInputSelect>

                    <PromptInputSelect
                      onValueChange={(value) => setPageCount(Number(value))}
                      value={String(pageCount)}
                    >
                      <PromptInputSelectTrigger className="h-8 w-24 rounded-full border border-black/8 bg-white/70 px-3 text-xs text-[#4d3c33]">
                        <PromptInputSelectValue />
                      </PromptInputSelectTrigger>
                      <PromptInputSelectContent>
                        {[3, 4, 5, 6, 7, 8].map((count) => (
                          <PromptInputSelectItem key={count} value={String(count)}>
                            {count} 页
                          </PromptInputSelectItem>
                        ))}
                      </PromptInputSelectContent>
                    </PromptInputSelect>
                  </PromptInputTools>

                  <PromptInputSubmit
                    className="rounded-full bg-[#1f1915] px-4 text-white hover:bg-[#322720]"
                    disabled={status === "submitted"}
                    status={status}
                  />
                </PromptInputFooter>
              </PromptInput>
              {error ? (
                <p className="mt-3 text-sm text-[#b63a2b]">{error}</p>
              ) : null}
            </div>
          </section>

          <aside className="flex min-h-[780px] flex-col overflow-hidden rounded-[32px] border border-black/8 bg-white/76 shadow-[0_18px_80px_rgba(32,20,12,0.08)] backdrop-blur">
            <div className="border-b border-black/6 px-5 py-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.28em] text-[#9a5b49]">
                    Card Rail
                  </p>
                  <h2 className="mt-1 text-2xl leading-none font-semibold text-[#1f1915]">
                    当前卡组
                  </h2>
                </div>
                <div className="rounded-full border border-black/8 bg-[#fff8f0] px-3 py-1 text-xs text-[#6d5c4f]">
                  {deck.cards.length} 页
                </div>
              </div>
              <p className="mt-3 text-sm leading-6 text-[#6d5c4f]">
                先浏览整组节奏，点击缩略卡切页；要改内容，直接点卡片右上角编辑。
              </p>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
              {deck.cards.map((card, index) => {
                const isActive = card.id === selectedCard?.id;

                return (
                  <div
                    className={cn(
                      "relative rounded-[28px] transition",
                      isActive &&
                        "bg-[linear-gradient(180deg,rgba(182,58,43,0.08),rgba(182,58,43,0.03))] p-1"
                    )}
                    key={card.id}
                  >
                    <Button
                      className={cn(
                        "absolute top-4 right-4 z-10 rounded-full border border-black/8 bg-white/88 text-[#3b2f29] shadow-sm hover:bg-white",
                        isActive && "border-[#b63a2b]/20"
                      )}
                      onClick={() => openCardEditor(card.id)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      <PencilLineIcon className="size-3.5" />
                      编辑
                    </Button>

                    <button
                      className={cn(
                        "block w-full rounded-[28px] text-left outline-none ring-offset-0 transition focus-visible:ring-2 focus-visible:ring-[#b63a2b]/40",
                        !isActive && "hover:-translate-y-0.5"
                      )}
                      onClick={() => setSelectedCardId(card.id)}
                      type="button"
                    >
                      <CardPreview
                        card={card}
                        className={cn(
                          "w-full",
                          isActive && "ring-1 ring-[#b63a2b]/18"
                        )}
                        compact
                        deck={deck}
                        index={index}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-black/6 px-4 py-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.28em] text-[#9a5b49]">
                    Saved Projects
                  </p>
                  <p className="mt-1 text-sm text-[#6d5c4f]">
                    本地存档 {savedProjects.length}
                  </p>
                </div>
                <Button
                  className="rounded-full"
                  onClick={handleSaveProject}
                  variant="outline"
                >
                  <SaveIcon className="size-4" />
                  保存
                </Button>
              </div>

              <div className="mt-3 max-h-[220px] space-y-2 overflow-y-auto">
                {savedProjects.length === 0 ? (
                  <div className="rounded-[22px] border border-dashed border-black/10 bg-white/60 p-4 text-sm leading-6 text-[#6d5c4f]">
                    还没有本地项目。保存后，这组卡片会出现在这里。
                  </div>
                ) : (
                  savedProjects.map((project) => (
                    <div
                      className={cn(
                        "flex items-start gap-2 rounded-[22px] border p-3",
                        currentProjectId === project.id
                          ? "border-[#b63a2b]/25 bg-[#fff8f0]"
                          : "border-black/8 bg-white/70"
                      )}
                      key={project.id}
                    >
                      <button
                        className="min-w-0 flex-1 text-left"
                        onClick={() => handleLoadProject(project)}
                        type="button"
                      >
                        <p className="truncate text-sm font-medium text-[#1f1915]">
                          {project.name}
                        </p>
                        <p className="mt-1 text-xs text-[#6d5c4f]">
                          {platformLabels[project.platform]} / {styleLabels[project.style]}
                        </p>
                        <p className="mt-1 text-xs text-[#8a7768]">
                          {formatSavedTime(project.updatedAt)}
                        </p>
                      </button>
                      <Button
                        className="rounded-full"
                        onClick={() => handleDeleteProject(project.id)}
                        size="icon-xs"
                        variant="ghost"
                      >
                        <Trash2Icon className="size-3.5" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>

          <section className="overflow-hidden rounded-[32px] border border-black/8 bg-white/76 shadow-[0_18px_80px_rgba(32,20,12,0.08)] backdrop-blur">
            <div className="border-b border-black/6 px-5 py-5 sm:px-6">
              <div className="flex flex-col gap-5 2xl:flex-row 2xl:items-end 2xl:justify-between">
                <div className="max-w-3xl">
                  <p className="text-[11px] uppercase tracking-[0.28em] text-[#9a5b49]">
                    Preview
                  </p>
                  <h2 className="mt-1 text-3xl leading-tight font-semibold text-[#1f1915] xl:text-[42px]">
                    {deck.title}
                  </h2>
                  <p className="mt-3 max-w-3xl text-sm leading-7 text-[#5a4c42]">
                    {deck.subtitle}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    className="rounded-full"
                    onClick={() => setIsDeckEditorOpen(true)}
                    variant="outline"
                  >
                    <Settings2Icon className="size-4" />
                    编辑卡组
                  </Button>
                  <Button
                    className="rounded-full"
                    onClick={() => openCardEditor()}
                    variant="outline"
                  >
                    <PencilLineIcon className="size-4" />
                    编辑当前卡片
                  </Button>
                  <Button
                    className="rounded-full bg-[#1f1915] text-white hover:bg-[#322720]"
                    disabled={isExporting !== null}
                    onClick={() => void handleExportCurrent()}
                  >
                    <DownloadIcon className="size-4" />
                    {isExporting === "current" ? "导出中" : "导出当前页"}
                  </Button>
                  <Button
                    className="rounded-full"
                    disabled={isExporting !== null}
                    onClick={() => void handleExportAll()}
                    variant="outline"
                  >
                    <ArrowRightIcon className="size-4" />
                    {isExporting === "all" ? "批量导出中" : "导出整组"}
                  </Button>
                </div>
              </div>
            </div>
            <div className="grid gap-6 p-5 2xl:grid-cols-[minmax(0,1fr)_340px] 2xl:p-6">
              <div className="space-y-5">
                <div className="flex flex-wrap gap-2 text-xs text-[#4d3c33]">
                  <div className="rounded-full border border-black/8 bg-[#fff8f0] px-3 py-1">
                    Audience: {deck.audience}
                  </div>
                  <div className="rounded-full border border-black/8 bg-[#fff8f0] px-3 py-1">
                    Platform: {platformLabels[deck.platform]}
                  </div>
                  <div className="rounded-full border border-black/8 bg-[#fff8f0] px-3 py-1">
                    Style: {styleLabels[deck.style]}
                  </div>
                </div>

                {selectedCard ? (
                  <CardPreview
                    card={selectedCard}
                    className="mx-auto w-full max-w-[760px]"
                    deck={deck}
                    index={selectedCardIndex}
                  />
                ) : null}
              </div>

              <div className="space-y-4">
                <div className="rounded-[28px] border border-black/8 bg-[#fff8f0] p-5">
                  <p className="text-[11px] uppercase tracking-[0.28em] text-[#9a5b49]">
                    当前页说明
                  </p>
                  <h3 className="mt-3 text-2xl leading-tight font-semibold text-[#1f1915]">
                    {selectedCard?.title}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-[#5a4c42]">
                    {selectedCard?.summary}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2 text-xs text-[#6d5c4f]">
                    <span className="rounded-full border border-black/8 px-2 py-1">
                      类型: {selectedCard?.type}
                    </span>
                    <span className="rounded-full border border-black/8 px-2 py-1">
                      标签: {selectedCard?.accent}
                    </span>
                  </div>
                </div>

                <div className="rounded-[28px] border border-black/8 bg-white p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.28em] text-[#9a5b49]">
                        内容结构
                      </p>
                      <p className="mt-2 text-sm leading-6 text-[#6d5c4f]">
                        当前页共有 {selectedCardBlocks.length} 个内容块。
                      </p>
                    </div>
                    <Button
                      className="rounded-full"
                      onClick={() => openCardEditor()}
                      variant="outline"
                    >
                      <PencilLineIcon className="size-4" />
                      编辑
                    </Button>
                  </div>

                  <div className="mt-4 space-y-3">
                    {selectedCardBlocks.map((block, index) => (
                      <div
                        className="rounded-[20px] border border-black/8 bg-[#fffaf5] p-4"
                        key={`${selectedCard?.id}-${block.kind}-${index}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] uppercase tracking-[0.24em] text-[#9a5b49]">
                            {blockKindLabels[block.kind]}
                          </p>
                          <span className="text-[11px] text-[#8a7768]">
                            #{index + 1}
                          </span>
                        </div>
                        <p className="mt-2 text-sm leading-6 text-[#4d3c33]">
                          {block.kind === "paragraph" && block.body}
                          {(block.kind === "bullets" || block.kind === "steps") &&
                            `${block.items?.length ?? 0} 条内容`}
                          {block.kind === "quote" && block.quote}
                          {block.kind === "compare" &&
                            `${block.leftLabel ?? "左侧"} / ${block.rightLabel ?? "右侧"}`}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-[28px] border border-black/8 bg-[#1f1915] p-5 text-[#f7efe6]">
                  <p className="text-[11px] uppercase tracking-[0.28em] text-[#d9b87d]">
                    Export & Save
                  </p>
                  <ul className="mt-4 space-y-3 text-sm leading-7 text-[#f7efe6]/78">
                    <li>编辑改为弹窗后，主预览区会保持完整，不再被表单挤压。</li>
                    <li>卡片导出基于同一套预览组件，尽量保持所见即所得。</li>
                    <li>本地保存会保留卡组、设置和对话记录，方便继续迭代。</li>
                  </ul>
                  <p className="mt-4 text-xs text-[#f7efe6]/55">
                    最近一次主题：{latestPrompt}
                  </p>
                  {saveMessage ? (
                    <p className="mt-2 text-xs text-[#f0d9c7]">{saveMessage}</p>
                  ) : null}
                </div>
              </div>
            </div>
          </section>
        </section>

        <Dialog onOpenChange={setIsDeckEditorOpen} open={isDeckEditorOpen}>
          <DialogContent className="max-h-[85vh] max-w-[720px] overflow-y-auto rounded-[28px] border border-black/8 bg-[#fffaf5] p-0 sm:max-w-[720px]">
            <DialogHeader className="border-b border-black/6 px-6 py-5">
              <DialogTitle className="text-xl text-[#1f1915]">
                编辑卡组信息
              </DialogTitle>
              <DialogDescription className="text-[#6d5c4f]">
                这里调整整组卡片的标题、摘要和目标受众，不影响分页结构。
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 px-6 py-5">
              <div>
                <label className="mb-2 block text-xs text-[#6d5c4f]">卡组标题</label>
                <Input
                  className="h-11 border-black/10 bg-white"
                  onChange={(event) => updateDeckField("title", event.target.value)}
                  value={deck.title}
                />
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#6d5c4f]">卡组摘要</label>
                <Textarea
                  className="min-h-28 border-black/10 bg-white"
                  onChange={(event) => updateDeckField("subtitle", event.target.value)}
                  value={deck.subtitle}
                />
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#6d5c4f]">目标受众</label>
                <Input
                  className="h-11 border-black/10 bg-white"
                  onChange={(event) => updateDeckField("audience", event.target.value)}
                  value={deck.audience}
                />
              </div>
            </div>

            <DialogFooter className="border-black/6 bg-[#fff8f0]" showCloseButton>
              <Button
                className="rounded-full bg-[#1f1915] text-white hover:bg-[#322720]"
                onClick={() => setIsDeckEditorOpen(false)}
                type="button"
              >
                完成
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog onOpenChange={setIsCardEditorOpen} open={isCardEditorOpen}>
          <DialogContent className="max-h-[88vh] max-w-[960px] overflow-y-auto rounded-[28px] border border-black/8 bg-[#fffaf5] p-0 sm:max-w-[960px]">
            <DialogHeader className="border-b border-black/6 px-6 py-5">
              <DialogTitle className="text-xl text-[#1f1915]">
                编辑当前卡片
              </DialogTitle>
              <DialogDescription className="text-[#6d5c4f]">
                当前是第 {selectedCardIndex + 1} 页。修改后会即时同步到主预览。
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 px-6 py-5">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs text-[#6d5c4f]">眉题</label>
                  <Input
                    className="h-11 border-black/10 bg-white"
                    onChange={(event) =>
                      updateSelectedCardField("eyebrow", event.target.value)
                    }
                    value={selectedCard?.eyebrow ?? ""}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-xs text-[#6d5c4f]">标签</label>
                  <Input
                    className="h-11 border-black/10 bg-white"
                    onChange={(event) =>
                      updateSelectedCardField("accent", event.target.value)
                    }
                    value={selectedCard?.accent ?? ""}
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#6d5c4f]">标题</label>
                <Textarea
                  className="min-h-24 border-black/10 bg-white"
                  onChange={(event) =>
                    updateSelectedCardField("title", event.target.value)
                  }
                  value={selectedCard?.title ?? ""}
                />
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#6d5c4f]">摘要</label>
                <Textarea
                  className="min-h-28 border-black/10 bg-white"
                  onChange={(event) =>
                    updateSelectedCardField("summary", event.target.value)
                  }
                  value={selectedCard?.summary ?? ""}
                />
              </div>

              <div className="space-y-4">
                {selectedCardBlocks.map((block, blockIndex) => (
                  <div
                    className="rounded-[24px] border border-black/8 bg-white p-4"
                    key={`${selectedCard?.id}-${block.kind}-${blockIndex}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[11px] uppercase tracking-[0.24em] text-[#9a5b49]">
                        内容块 {blockIndex + 1}
                      </p>
                      <span className="rounded-full border border-black/8 px-2 py-1 text-[11px] text-[#6d5c4f]">
                        {blockKindLabels[block.kind]}
                      </span>
                    </div>

                    {block.kind === "paragraph" ? (
                      <div className="mt-3">
                        <label className="mb-2 block text-xs text-[#6d5c4f]">正文</label>
                        <Textarea
                          className="min-h-28 border-black/10 bg-[#fffaf5]"
                          onChange={(event) =>
                            updateSelectedCardBlock(blockIndex, (current) => ({
                              ...current,
                              body: event.target.value,
                            }))
                          }
                          value={block.body ?? ""}
                        />
                      </div>
                    ) : null}

                    {(block.kind === "bullets" || block.kind === "steps") ? (
                      <div className="mt-3">
                        <label className="mb-2 block text-xs text-[#6d5c4f]">
                          每行一条
                        </label>
                        <Textarea
                          className="min-h-32 border-black/10 bg-[#fffaf5]"
                          onChange={(event) =>
                            updateSelectedCardBlock(blockIndex, (current) => ({
                              ...current,
                              items: linesToItems(event.target.value),
                            }))
                          }
                          value={(block.items ?? []).join("\n")}
                        />
                      </div>
                    ) : null}

                    {block.kind === "quote" ? (
                      <div className="mt-3">
                        <label className="mb-2 block text-xs text-[#6d5c4f]">引用</label>
                        <Textarea
                          className="min-h-28 border-black/10 bg-[#fffaf5]"
                          onChange={(event) =>
                            updateSelectedCardBlock(blockIndex, (current) => ({
                              ...current,
                              quote: event.target.value,
                            }))
                          }
                          value={block.quote ?? ""}
                        />
                      </div>
                    ) : null}

                    {block.kind === "compare" ? (
                      <div className="mt-3 grid gap-3 md:grid-cols-2">
                        <div>
                          <label className="mb-2 block text-xs text-[#6d5c4f]">
                            左侧标题
                          </label>
                          <Input
                            className="h-11 border-black/10 bg-[#fffaf5]"
                            onChange={(event) =>
                              updateSelectedCardBlock(blockIndex, (current) => ({
                                ...current,
                                leftLabel: event.target.value,
                              }))
                            }
                            value={block.leftLabel ?? ""}
                          />
                        </div>
                        <div>
                          <label className="mb-2 block text-xs text-[#6d5c4f]">
                            右侧标题
                          </label>
                          <Input
                            className="h-11 border-black/10 bg-[#fffaf5]"
                            onChange={(event) =>
                              updateSelectedCardBlock(blockIndex, (current) => ({
                                ...current,
                                rightLabel: event.target.value,
                              }))
                            }
                            value={block.rightLabel ?? ""}
                          />
                        </div>
                        <div>
                          <label className="mb-2 block text-xs text-[#6d5c4f]">
                            左侧内容
                          </label>
                          <Textarea
                            className="min-h-24 border-black/10 bg-[#fffaf5]"
                            onChange={(event) =>
                              updateSelectedCardBlock(blockIndex, (current) => ({
                                ...current,
                                leftValue: event.target.value,
                              }))
                            }
                            value={block.leftValue ?? ""}
                          />
                        </div>
                        <div>
                          <label className="mb-2 block text-xs text-[#6d5c4f]">
                            右侧内容
                          </label>
                          <Textarea
                            className="min-h-24 border-black/10 bg-[#fffaf5]"
                            onChange={(event) =>
                              updateSelectedCardBlock(blockIndex, (current) => ({
                                ...current,
                                rightValue: event.target.value,
                              }))
                            }
                            value={block.rightValue ?? ""}
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            <DialogFooter className="border-black/6 bg-[#fff8f0]" showCloseButton>
              <Button
                className="rounded-full bg-[#1f1915] text-white hover:bg-[#322720]"
                onClick={() => setIsCardEditorOpen(false)}
                type="button"
              >
                完成
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-[-200vw] opacity-0"
      >
        {deck.cards.map((card, index) => (
          <div
            className="w-[1080px] p-8"
            key={card.id}
            ref={setExportNode(card.id)}
            style={{ backgroundColor: deck.palette.background }}
          >
            <CardPreview
              card={card}
              className="w-[1016px]"
              deck={deck}
              index={index}
            />
          </div>
        ))}
      </div>
    </main>
  );
}
