"use client";

import React from "react";
import { Authenticated, Unauthenticated } from "convex/react";
import { SignInButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { SessionsList } from "@/components/SessionsList";

export default function Home() {
  return (
    <main className="min-h-screen bg-zinc-50 font-sans dark:bg-black">
      <div className="max-w-6xl mx-auto px-4 py-16">
        <div className="flex flex-col items-center gap-6 text-center mb-12">
          <h1 className="max-w-xs text-3xl font-semibold leading-10 tracking-tight text-black dark:text-zinc-50">
            Welcome to Stom v2
          </h1>
          <p className="text-lg text-zinc-600 dark:text-zinc-400">
            Node-based execution system
          </p>
        </div>
        
        <Authenticated>
          <div className="max-w-4xl mx-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-black dark:text-zinc-50">
                Your Sessions
              </h2>
              <div className="flex gap-4 items-center">
                <Link 
                  href="/sessions/new"
                  className="rounded-lg bg-blue-500 px-4 py-2 text-white transition-colors hover:bg-blue-600"
                >
                  New Session
                </Link>
                <UserButton />
              </div>
            </div>
            <SessionsList />
          </div>
        </Authenticated>

        <Unauthenticated>
          <div className="flex flex-col items-center gap-4">
            <p className="text-lg text-zinc-600 dark:text-zinc-400">
              Please sign in to continue.
            </p>
            <SignInButton />
          </div>
        </Unauthenticated>
      </div>
    </main>
  );
}
