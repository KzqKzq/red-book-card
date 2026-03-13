# AI 信息卡片生成应用技术方案

## 1. 文档信息

- 文档版本: v0.1
- 更新时间: 2026-03-13
- 适用阶段: MVP 到 V1

## 2. 技术栈结论

你确认主框架应为 `Next.js` 后，技术栈需要收敛为单一 React 路线。

不建议继续同时保留:

- `Next.js`
- `NuxtJS`

这两条路线分别属于 React 和 Vue 生态，不能同时作为同一个前端应用的主框架。

本项目建议采用以下主栈:

- 前端框架: Next.js App Router + React + TypeScript
- 样式方案: Tailwind CSS
- UI 组件: shadcn/ui
- AI 交互层: Vercel AI SDK
- AI 对话组件: Vercel AI Elements
- 部署平台: Vercel

## 3. 为什么建议放弃 Nuxt 作为主框架

本项目核心是一个强交互、重前端渲染、偏工作台型的应用，而不是内容型站点。

不选 Nuxt 作为主框架的原因:

- 当前需求更匹配 React 生态，尤其是 `shadcn/ui` 和 `AI Elements` 的组合
- Next.js 与 Vercel 部署和 AI 接口集成更直接
- 该产品首阶段对 SEO 和传统 SSR 依赖不高
- 小红书卡片预览、编辑、导出本质上是前端工作台场景

如果后续你明确要转 Vue 生态，再考虑改为:

- Nuxt 4 + Vue 3 + Tailwind CSS + Nuxt UI

但这将不再是当前这套 React 技术方案。

## 4. 官方兼容性依据

以下判断基于官方文档:

- AI SDK 官方文档说明其支持 React、Next.js、Vue、Svelte、Node.js 等
- AI Elements 官方说明其是用于 Vercel AI SDK 的 React 组件库
- AI Elements 官方说明其构建在 `shadcn/ui` 之上
- shadcn/ui 官方提供 `Next.js` 安装方案
- Nuxt 官方文档明确 Nuxt 使用 Vue.js 作为前端框架

因此，若你要保留 `Next.js + React + shadcn/ui + AI Elements`，则 `NuxtJS` 应从主栈中移除。

## 5. 推荐技术架构

### 5.1 前端

- Next.js App Router
- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- AI Elements

职责:

- 对话输入与生成流程
- 卡片编辑与预览
- 模板切换
- 导出操作

### 5.2 AI 服务层

- Vercel AI SDK
- 后端可通过 Vercel Functions 暴露生成接口

职责:

- 组织 prompt
- 调用模型
- 结构化返回卡片内容
- 支持流式输出
- 支持局部重生成

### 5.3 渲染与导出层

- React 组件化模板渲染
- DOM 转图片导出方案

职责:

- 统一预览与导出渲染逻辑
- 将卡片数据映射到模板
- 控制多页导出
- 保证中文排版稳定

## 6. 架构原则

- 单一前端主框架: 只保留 React，不混用 Nuxt
- 模板驱动: 卡片模板由配置和组件共同决定
- 数据驱动: AI 输出结构化 JSON，而不是直接输出 HTML
- 预览即导出: 尽量复用同一套渲染组件
- 局部可重生成: 支持单卡片级别的 AI 重写

## 7. 核心模块设计

### 7.1 聊天工作台模块

负责承接用户输入和 AI 生成过程。

建议内容:

- 输入框
- 快捷提示词
- 对话记录
- 生成状态
- 再生成操作

建议使用:

- `@ai-sdk/react` 管理聊天状态和流式响应
- `AI Elements` 实现消息列表、输入区和响应展示

### 7.2 卡片编辑器模块

负责将 AI 输出的结构化数据转为可编辑卡片。

能力包括:

- 卡片预览
- 文本编辑
- 卡片顺序调整
- 样式切换
- 页面增删

注意:

- 第一阶段不做完全自由拖拽
- 编辑行为围绕内容和模板参数展开

### 7.3 模板系统模块

模板按内容结构组织，而不是按页面皮肤组织。

建议类型:

- `cover`
- `list`
- `steps`
- `compare`
- `quote`
- `stats`
- `summary`

每个模板应包含:

- 模板元信息
- 支持的数据字段
- 布局规则
- 默认样式变量
- 导出尺寸约束

### 7.4 主题系统模块

主题是模板外的一层视觉皮肤。

建议主题变量:

- 主色
- 辅助色
- 背景色
- 字体层级
- 圆角
- 阴影
- 间距

### 7.5 导出模块

负责将当前卡片组导出为图片。

MVP 要求:

- 批量导出 PNG
- 支持小红书竖版尺寸
- 支持微信通用分享图
- 预览与导出尽量一致

## 8. 数据结构建议

建议采用结构化内容对象，避免让模型直接生成最终界面代码。

### 8.1 Project

表示一次完整的创作任务。

字段建议:

- `id`
- `title`
- `platform`
- `topic`
- `audience`
- `stylePreference`
- `status`
- `createdAt`
- `updatedAt`

### 8.2 Deck

表示一组卡片。

字段建议:

- `id`
- `projectId`
- `themeId`
- `cards`
- `exportConfig`

### 8.3 Card

表示单页卡片。

字段建议:

- `id`
- `type`
- `templateId`
- `title`
- `subtitle`
- `blocks`
- `notes`

### 8.4 ContentBlock

表示卡片内的内容块。

字段建议:

- `id`
- `kind`
- `text`
- `items`
- `emphasis`
- `meta`

### 8.5 Theme

字段建议:

- `id`
- `name`
- `colors`
- `typography`
- `spacing`
- `effects`

## 9. AI 输出协议建议

模型输出建议固定为 JSON 结构，再由前端渲染。

示例结构:

```json
{
  "deckTitle": "减脂早餐攻略",
  "themeSuggestion": "clean-redbook",
  "cards": [
    {
      "type": "cover",
      "title": "7天减脂早餐思路",
      "subtitle": "简单、饱腹、适合上班族",
      "blocks": []
    },
    {
      "type": "list",
      "title": "早餐搭配原则",
      "blocks": [
        {
          "kind": "bullets",
          "items": ["蛋白质优先", "控制精制糖", "增加饱腹感"]
        }
      ]
    }
  ]
}
```

建议使用:

- `generateObject` 或 `streamObject`
- `zod` 定义 schema

这样可以降低输出失控概率，也便于局部重生成。

## 10. 前端目录结构建议

```text
src/
app/
  page.tsx
  workspace/[projectId]/page.tsx
  export/[projectId]/page.tsx
  api/
    chat/route.ts
components/
  ai/
  ui/
  cards/
  layout/
features/
  chat/
  editor/
  templates/
  export/
  projects/
lib/
  ai/
  export/
  utils/
  schemas/
styles/
types/
```

模块说明:

- `components/ui`: shadcn/ui 组件
- `components/ai`: AI Elements 包装层
- `components/cards`: 卡片模板组件
- `features/chat`: 对话工作台
- `features/editor`: 卡片编辑器
- `features/templates`: 模板和主题配置
- `features/export`: 导出逻辑
- `lib/ai`: AI SDK 请求和 schema

## 11. 路由与页面划分建议

### 11.1 `app/page.tsx`

主页兼需求输入页。

### 11.2 `app/workspace/[projectId]/page.tsx`

主工作台页面，包含:

- 左侧对话区
- 中间卡片缩略列表
- 右侧当前卡片预览与编辑

### 11.3 `app/export/[projectId]/page.tsx`

导出页面。

## 12. 状态管理建议

MVP 先保持简单:

- 本地组件状态 + React Context
- 服务端状态通过 AI SDK 请求管理

当项目复杂度提高后，再视情况引入:

- Zustand
- TanStack Query

当前不建议一开始就把状态层做得过重。

## 13. 导出实现建议

导出是本产品体验关键。

优先原则:

- 预览组件和导出组件共用
- 控制固定尺寸
- 统一字体和行高

技术实现建议:

- 使用前端 DOM 渲染卡片
- 将单卡片节点转换为图片
- 多页卡片顺序批量导出

风险点:

- 中文字体未加载完时导出会错位
- 阴影、渐变和复杂滤镜可能影响导出稳定性
- 长文本会导致分页和高度不稳定

## 14. 部署建议

建议部署到 Vercel。

原因:

- 与 AI SDK 配套自然
- 前后端一体部署方便
- 适合快速迭代 MVP

建议部署形态:

- Next.js 应用由 Vercel 托管
- AI 接口通过 Next.js Route Handlers 或 Server Actions 暴露
- 环境变量托管在 Vercel 项目配置中

## 15. 开发优先级

### 15.1 第一阶段

- 初始化 Next.js + Tailwind + shadcn/ui
- 接入 AI SDK
- 接入 AI Elements，完成对话界面
- 定义卡片数据 schema
- 完成 3 到 4 个基础模板
- 打通预览和导出链路

### 15.2 第二阶段

- 增加更多模板
- 支持局部重生成
- 支持主题切换
- 支持项目保存

### 15.3 第三阶段

- 支持外部资料输入
- 支持来源引用
- 支持更丰富的图表和可视化块

## 16. 最终建议

技术栈建议正式定为:

- Next.js
- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Vercel AI SDK
- Vercel AI Elements
- Vercel

`NuxtJS` 不建议保留在同一应用的主技术栈中。若你后面明确要走 Vue 路线，再单独切换整套方案，而不是与 React 混用。
