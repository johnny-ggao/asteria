import { useEffect, useMemo, useState } from "react";

import { SHIKI_LANG_WHITELIST } from "./extToLang";

type ThemedLine = Array<{ content: string; color?: string }>;

export interface SyntaxHighlightProps {
  body: string;
  lang: string;
}

type ShikiTheme = "github-light" | "github-dark";

function resolveTheme(): ShikiTheme {
  return document.documentElement.dataset.theme === "dark"
    ? "github-dark"
    : "github-light";
}

export function SyntaxHighlight({ body, lang }: SyntaxHighlightProps): React.ReactElement {
  const [tokens, setTokens] = useState<ThemedLine[] | null>(null);
  const [theme, setTheme] = useState<ShikiTheme>(resolveTheme);

  const lines = useMemo(() => body.split("\n"), [body]);

  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      setTheme(resolveTheme());
    });
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function highlight(): Promise<void> {
      if (lang === "plaintext") {
        setTokens(null);
        return;
      }

      try {
        const { getSingletonHighlighter } = await import("shiki/bundle/web");
        const hl = await getSingletonHighlighter({
          themes: ["github-light", "github-dark"],
          langs: SHIKI_LANG_WHITELIST as never[],
        });
        const result = hl.codeToTokens(body, { lang: lang as never, theme });
        if (cancelled) {
          return;
        }
        setTokens(
          result.tokens.map((line) =>
            line.map((token) => ({
              content: token.content,
              color: token.color,
            })),
          ),
        );
      } catch {
        if (!cancelled) {
          setTokens(null);
        }
      }
    }

    void highlight();

    return () => {
      cancelled = true;
    };
  }, [body, lang, theme]);

  if (body === "") {
    return (
      <div className="fp-line">
        <span className="fp-ln">1</span>
        <span className="fp-lc">{"\u00a0"}</span>
      </div>
    );
  }

  if (tokens) {
    return (
      <>
        {tokens.map((line, index) => (
          <div className="fp-line" key={index}>
            <span className="fp-ln">{index + 1}</span>
            <span className="fp-lc">
              {line.map((token, tokenIndex) => (
                <span key={tokenIndex} style={{ color: token.color }}>
                  {token.content || "\u00a0"}
                </span>
              ))}
            </span>
          </div>
        ))}
      </>
    );
  }

  return (
    <>
      {lines.map((line, index) => (
        <div className="fp-line" key={index}>
          <span className="fp-ln">{index + 1}</span>
          <span className="fp-lc">{line || "\u00a0"}</span>
        </div>
      ))}
    </>
  );
}
