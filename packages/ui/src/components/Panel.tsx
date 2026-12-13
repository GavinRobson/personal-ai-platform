import type { ReactNode } from "react";

interface PanelProps {
  title?: string;
  children: ReactNode;
}

export function Panel({
  title,
  children
}: PanelProps) {
  return (
    <section className="pai-panel">
      {title && (
        <h2 className="pai-panel-title">
          {title}
        </h2>
      )}

      {children}
    </section>
  );
}
