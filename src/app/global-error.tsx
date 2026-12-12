"use client";

// Last resort: used only when the root layout itself fails. It replaces the whole document, so it
// carries its own <html>/<body> and plain inline styles (the app's stylesheet may not be available).
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          background: "#1c1b18",
          color: "#f1ede4",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
          padding: "1.5rem",
        }}
      >
        <div style={{ maxWidth: "26rem" }}>
          <h1 style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>Something went wrong</h1>
          <p style={{ opacity: 0.75, marginBottom: "1.25rem" }}>
            Diaz Finance could not start. Your data is safe. Please try again.
          </p>
          <button
            onClick={() => retry()}
            style={{
              background: "#d9a441",
              color: "#1c1b18",
              border: 0,
              borderRadius: "0.5rem",
              padding: "0.7rem 1.1rem",
              fontWeight: 600,
              fontSize: "1rem",
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
