import type { ReactNode } from "react";

import type { NavigationPosition } from "@personal-ai/contracts";

interface WorkspaceLayoutProps {
  position: NavigationPosition;
  navigation: ReactNode;
  children: ReactNode;
  preview?: boolean;
}

export function WorkspaceLayout({
  position,
  navigation,
  children,
  preview = false,
}: WorkspaceLayoutProps) {
  return (
    <div
      className={[
        "workspace-layout",
        `workspace-layout-${position}`,
        preview ? "workspace-layout-preview" : "",
      ].join(" ")}
    >
      <div className="workspace-navigation-region">{navigation}</div>

      <div className="workspace-content-region">{children}</div>
    </div>
  );
}
