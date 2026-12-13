import type { ReactNode } from "react";

interface StackProps {
  direction?: "row" | "column";
  gap?: "small" | "medium" | "large";
  align?: "start" | "center" | "end";
  children: ReactNode;
}

export function Stack({
  direction = "column",
  gap = "medium",
  align = "center",
  children
}: StackProps) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: direction,
        alignItems: align,
        gap: `var(--pai-spacing-${gap})`
      }}
    >
      {children}
    </div>
  );
}
