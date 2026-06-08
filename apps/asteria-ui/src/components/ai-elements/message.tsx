/**
 * Ported 1:1 from apps/desktop-ui/src/components/ai-elements/message.tsx:336-354.
 * Only MessageResponse + its type — the assistant reply markdown wrapper.
 */
import { memo, type ComponentProps } from "react";
import { Streamdown } from "streamdown";
import { streamdownBaseProps } from "./streamdownConfig";
import { cn } from "./utils";

export type MessageResponseProps = ComponentProps<typeof Streamdown>;

export const MessageResponse = memo(
  ({ className, ...props }: MessageResponseProps) => (
    <Streamdown
      {...streamdownBaseProps}
      className={cn(
        "ai-elements-message-response md-content",
        "size-full [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
        className
      )}
      {...props}
    />
  ),
  (prevProps, nextProps) =>
    prevProps.children === nextProps.children &&
    nextProps.isAnimating === prevProps.isAnimating
);

MessageResponse.displayName = "MessageResponse";
