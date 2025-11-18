"use client";

import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#C1C1C1] flex flex-col">
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-16">
          <Link
            href="/about"
            className="text-white uppercase font-sans font-semibold text-6xl tracking-wide hover:opacity-80 transition-opacity"
          >
            ABOUT
          </Link>
          <Link
            href="/new"
            className="text-white uppercase font-sans font-semibold text-6xl tracking-wide hover:opacity-80 transition-opacity"
          >
            NEW ADVENTURES
          </Link>
          <Link
            href="/history"
            className="text-white uppercase font-sans font-semibold text-6xl tracking-wide hover:opacity-80 transition-opacity"
          >
            PAST DISCOVERIES
          </Link>
        </div>
      </div>
    </main>
  );
}
