import type { ReactNode } from "react";

interface TextProps {
  variant?: "body" | "muted" | "heading" | "display";
  children: ReactNode;
}

export function Text({
  variant = "body",
  children
}: TextProps) {
  return (
    <span className={`pai-text--${variant}`}>
      {children}
    </span>
  );
}
