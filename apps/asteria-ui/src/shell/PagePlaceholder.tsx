interface PagePlaceholderProps {
  name: string;
}

/**
 * PagePlaceholder — temporary stub rendered for routes not yet implemented.
 * Each page slice replaces its own placeholder with the real component.
 */
export function PagePlaceholder({ name }: PagePlaceholderProps) {
  return (
    <div className="page-placeholder" style={{ display: "flex", alignItems: "center", justifyContent: "center", flex: 1, color: "var(--text-3)", fontSize: "var(--t-sm)" }}>
      {name}
    </div>
  );
}
