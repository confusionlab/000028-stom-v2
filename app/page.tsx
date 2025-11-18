"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";

export default function Home() {
  const router = useRouter();
  const { isLoaded } = useAuth();
  const currentUser = useQuery(api.users.getCurrentUser);

  useEffect(() => {
    if (isLoaded && !currentUser) {
      router.push("/sign-in");
    }
  }, [isLoaded, currentUser, router]);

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
