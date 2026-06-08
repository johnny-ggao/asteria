import { cjk } from "@streamdown/cjk";
import { code } from "@streamdown/code";
import { math } from "@streamdown/math";
import { mermaid } from "@streamdown/mermaid";

export const streamdownPlugins = { cjk, code, math, mermaid };

export const streamdownBaseProps = {
  plugins: streamdownPlugins,
  translations: {
    close: "关闭",
    copied: "已复制",
    copyLink: "复制链接",
    externalLinkWarning: "你将打开一个外部网站，请确认链接来源可信。",
    openExternalLink: "打开外部链接？",
    openLink: "打开链接",
  },
} as const;
