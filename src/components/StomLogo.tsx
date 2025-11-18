"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function StomLogo() {
  const pathname = usePathname();
  const isHomePage = pathname === "/";
  
  return (
    <Link
      href="/"
      className={`fixed top-8 left-8 text-sm z-50 transition-opacity hover:opacity-80 font-inter ${
        isHomePage ? "text-white" : "text-black"
      }`}
    >
      Stom
    </Link>
  );
}

