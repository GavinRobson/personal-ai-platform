import type { NavigationIcon, Workspace } from "@personal-ai/contracts";

export interface ResolvedNavigationItem {
  pageId: string;
  label: string;
  icon: NavigationIcon;
}

function defaultIcon(pageId: string): NavigationIcon {
  switch (pageId) {
    case "home":
      return "house";

    case "stopwatch":
      return "timer";

    default:
      return "grid";
  }
}

export function resolveNavigation(
  workspace: Workspace,
): ResolvedNavigationItem[] {
  const result: ResolvedNavigationItem[] = [];

  const included = new Set<string>();

  for (const item of workspace.navigation.items) {
    const page = workspace.pages.find((page) => page.id === item.pageId);

    if (!page) continue;

    result.push({
      pageId: page.id,
      label: item.label ?? page.name,
      icon: item.icon ?? defaultIcon(page.id),
    });

    included.add(page.id);
  }

  for (const page of workspace.pages) {
    if (included.has(page.id)) continue;

    result.push({
      pageId: page.id,
      label: page.name,
      icon: defaultIcon(page.id),
    });
  }

  return result;
}
