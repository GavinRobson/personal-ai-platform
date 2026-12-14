import type { Workspace } from "@personal-ai/contracts";

import { NavigationIcon } from "./NavigationIcon";
import { resolveNavigation } from "./resolveNavigation";

interface NavigationBarProps {
  workspace: Workspace;
  activePageId: string;
  onSelectPage?: (pageId: string) => void;
  preview?: boolean;
}

export function NavigationBar({
  workspace,
  activePageId,
  onSelectPage,
  preview = false,
}: NavigationBarProps) {
  const { navigation } = workspace;

  const items = resolveNavigation(workspace);

  const vertical =
    navigation.position === "left" || navigation.position === "right";

  return (
    <nav
      className={[
        "navigation-bar",
        `navigation-${navigation.appearance}`,
        `navigation-${navigation.size}`,
        vertical ? "navigation-vertical" : "navigation-horizontal",
      ].join(" ")}
      aria-label={preview ? "Proposed navigation" : "Workspace navigation"}
    >
      <div className="navigation-items">
        {items.map((item) => {
          const active = item.pageId === activePageId;

          return (
            <button
              key={item.pageId}
              type="button"
              className={[
                "navigation-item",
                active ? "navigation-item-active" : "",
              ].join(" ")}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              title={item.label}
              disabled={!onSelectPage}
              onClick={() => onSelectPage?.(item.pageId)}
            >
              <NavigationIcon name={item.icon} />

              {navigation.showLabels && (
                <span className="navigation-label">{item.label}</span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
