import { useTheme } from "./themeContext";

export function ThemePreviewBar() {
  const {
    candidate,
    committedTheme,
    acceptPreview,
    cancelPreview,
    error,
    isSaving,
  } = useTheme();

  if (!candidate && !error) return null;

  return (
    <section className="theme-preview-bar" aria-label="Theme preview controls">
      {candidate && (
        <>
          <div className="theme-preview-details">
            <strong>Previewing {candidate.theme.name}</strong>

            <span>Current saved theme: {committedTheme.name}</span>
          </div>

          <div className="theme-preview-actions">
            <button
              className="theme-preview-cancel"
              disabled={isSaving}
              onClick={cancelPreview}
            >
              Cancel
            </button>

            <button
              className="theme-preview-accept"
              disabled={isSaving}
              onClick={() => acceptPreview(candidate.id)}
            >
              {isSaving ? "Saving..." : "Accept theme"}
            </button>
          </div>
        </>
      )}

      {error && <p role="alert">{error}</p>}
    </section>
  );
}
