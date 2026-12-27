"use client";

/**
 * Last-resort boundary for errors thrown in the root layout itself. It must
 * render its own <html>/<body>, so it uses inline styles (app CSS may not be
 * available at this level).
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#111412",
          color: "#eef0e8",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
          padding: "1.5rem",
        }}
      >
        <div>
          <h1 style={{ fontSize: "1.25rem", fontWeight: 600, margin: 0 }}>Something went wrong</h1>
          <p style={{ color: "#9aa39a", marginTop: "0.5rem", fontSize: "0.875rem" }}>
            The app hit an unexpected error. Please reload.
          </p>
          {error?.digest && (
            <p style={{ color: "#9aa39a", marginTop: "0.5rem", fontSize: "0.75rem", fontFamily: "monospace" }}>
              Ref: {error.digest}
            </p>
          )}
          <button
            onClick={reset}
            style={{
              marginTop: "1.25rem",
              padding: "0.5rem 1rem",
              borderRadius: "0.5rem",
              border: "none",
              background: "#aecb5f",
              color: "#14201a",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
