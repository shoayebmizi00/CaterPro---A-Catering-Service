"use client";

import Image from "next/image";
import Link from "next/link";

const colors = {
  background: "#f6f4ee",
  foreground: "#21372e",
  muted: "#56665e",
  primary: "#284b3b",
  primaryForeground: "#ffffff",
};

export default function GlobalError() {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          background: colors.background,
          color: colors.foreground,
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
        }}
      >
        <main
          id="main-content"
          style={{
            margin: "0 auto",
            maxWidth: "42rem",
            minHeight: "100vh",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "5rem 1.5rem",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.75rem",
            }}
          >
            <Image
              src="/caterpro-logo.jpg"
              alt=""
              width={731}
              height={419}
              priority
              style={{
                width: "2.75rem",
                height: "2.75rem",
                objectFit: "cover",
                borderRadius: "9999px",
              }}
            />
            <p
              style={{
                margin: 0,
                fontSize: "0.875rem",
                fontWeight: 600,
                letterSpacing: "0.16em",
                textTransform: "uppercase",
              }}
            >
              CaterPro
            </p>
          </div>
          <h1
            style={{
              margin: "1rem 0 0",
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: "clamp(2rem, 5vw, 2.75rem)",
              fontWeight: 400,
              lineHeight: 1.15,
              letterSpacing: "-0.01em",
            }}
          >
            We’re having a little trouble.
          </h1>
          <p
            style={{
              margin: "0.75rem 0 0",
              maxWidth: "32rem",
              color: colors.muted,
              fontSize: "1rem",
              lineHeight: 1.6,
            }}
          >
            The page could not be displayed. Please refresh or return to
            CaterPro.
          </p>
          <Link
            href="/"
            style={{
              marginTop: "1.5rem",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "fit-content",
              minHeight: "2.75rem",
              padding: "0 1.25rem",
              borderRadius: "9999px",
              background: colors.primary,
              color: colors.primaryForeground,
              fontSize: "0.875rem",
              fontWeight: 500,
              textDecoration: "none",
            }}
          >
            Return home
          </Link>
        </main>
      </body>
    </html>
  );
}
