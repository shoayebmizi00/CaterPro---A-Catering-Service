"use client";

import Link from "next/link";

export default function GlobalError() {
  return (
    <html lang="en">
      <body className="bg-[#f6f4ee] text-[#21372e]">
        <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-20">
          <p className="text-sm font-semibold tracking-[0.16em] uppercase">
            CaterPro
          </p>
          <h1 className="mt-4 font-serif text-4xl tracking-tight">
            We’re having a little trouble.
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-6 text-[#56665e]">
            The page could not be displayed. Please refresh or return to
            CaterPro.
          </p>
          <Link
            className="mt-6 inline-flex min-h-11 w-fit items-center rounded-full bg-[#284b3b] px-5 text-sm font-medium text-white"
            href="/"
          >
            Return home
          </Link>
        </main>
      </body>
    </html>
  );
}
