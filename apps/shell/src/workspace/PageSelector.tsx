import type { Page } from "@personal-ai/contracts";

import { Button } from "@personal-ai/ui";

interface PageSelectorProps {
  pages: readonly Page[];
  activePageId: string;
  onSelectPage: (pageId: string) => void;
}

export function PageSelector({
  pages,
  activePageId,
  onSelectPage,
}: PageSelectorProps) {
  return (
    <nav className="workspace-page-selector" aria-label="Workspace pages">
      {pages.map((page) => (
        <Button
          key={page.id}
          variant={activePageId === page.id ? "primary" : "secondary"}
          aria-current={activePageId === page.id ? "page" : undefined}
          onClick={() => onSelectPage(page.id)}
        >
          {page.name}
        </Button>
      ))}
    </nav>
  );
}
