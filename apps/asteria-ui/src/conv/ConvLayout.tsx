/**
 * ConvLayout — the main layout region for the conversation page.
 *
 * Structural skeleton for Slice 1:
 *   .conv-layout                  — flex row, full height
 *     .conv-stream                — scrollable message stream
 *       .conv-stream-inner        — max-width container, flex column
 *         {children}
 *     [conv-rail placeholder]     — filled in S4a (FileExplorer)
 *
 * rail state wired to railOpen prop; drawer and overlay implemented in S4a.
 */

interface ConvLayoutProps {
  railOpen: boolean;
  children: React.ReactNode;
  /** Placeholder for right rail — S4a FileExplorer replaces this */
  railSlot?: React.ReactNode;
}

export function ConvLayout({ railOpen, children, railSlot }: ConvLayoutProps) {
  return (
    <div className={`conv-layout${railOpen ? " rail-open" : " rail-closed"}`}>
      <div className="conv-stream">
        <div className="conv-stream-inner">{children}</div>
      </div>
      {/*
       * Right rail — always rendered so CSS translateX transition works.
       * FileExplorer manages its own open/closed via aria-hidden + CSS.
       * Falls back to placeholder (pre-S4a) when no railSlot provided.
       */}
      {railSlot ?? null}
    </div>
  );
}
