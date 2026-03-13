import { toPng } from "html-to-image";

const sanitizeFilename = (value: string) =>
  value
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, "-")
    .slice(0, 60);

const downloadDataUrl = (dataUrl: string, filename: string) => {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
};

const waitForFonts = async () => {
  if ("fonts" in document) {
    await document.fonts.ready;
  }
};

export const exportCardNodeToPng = async (
  node: HTMLElement,
  filename: string
) => {
  await waitForFonts();

  const dataUrl = await toPng(node, {
    cacheBust: true,
    pixelRatio: 2,
  });

  downloadDataUrl(dataUrl, `${sanitizeFilename(filename)}.png`);
};

export const exportCardNodesToPng = async (
  nodes: Array<{ node: HTMLElement; filename: string }>
) => {
  for (const item of nodes) {
    await exportCardNodeToPng(item.node, item.filename);
  }
};
