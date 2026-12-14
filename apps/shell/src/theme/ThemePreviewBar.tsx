import { useTheme } from "./themeContext";

export function ThemePreviewBar() {
  const { candidate, committedTheme, acceptPreview, cancelPreview, error } =
    useTheme();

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
            <button className="theme-preview-cancel" onClick={cancelPreview}>
              Cancel
            </button>

            <button
              className="theme-preview-accept"
              onClick={() => acceptPreview(candidate.id)}
            >
              Accept theme
            </button>
          </div>
        </>
      )}

      {error && <p role="alert">{error}</p>}
    </section>
  );
}
