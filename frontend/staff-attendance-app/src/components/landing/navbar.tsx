"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";

const links = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-[#e4e9e5] bg-white/95 backdrop-blur">
      <nav className="mx-auto flex min-h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="Staflo home" className="flex items-center gap-2">
          <span className="text-2xl font-extrabold tracking-[-0.08em] text-[#14977e]">
            S
          </span>
          <span className="text-xl font-extrabold tracking-[-0.06em] text-[#173b37]">
            Staflo
          </span>
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-[#52615c] transition hover:text-[#087765]"
            >
              {link.label}
            </a>
          ))}

          <Link
            href="/login"
            className="text-sm font-semibold text-[#263b36] hover:text-[#087765]"
          >
            Log in
          </Link>

          <Link
            href="/register"
            className="rounded-md bg-[#f4a91f] px-5 py-3 text-sm font-bold text-[#182d29] transition hover:bg-[#e99b0d]"
          >
            Get started
          </Link>
        </div>

        <button
          type="button"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          className="inline-flex h-10 w-10 items-center justify-center border border-[#dce5df] text-[#173b37] md:hidden"
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </nav>

      {menuOpen && (
        <div className="border-t border-[#e4e9e5] bg-white px-4 py-4 md:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="px-2 py-3 text-sm font-medium text-[#52615c]"
              >
                {link.label}
              </a>
            ))}

            <Link
              href="/login"
              onClick={() => setMenuOpen(false)}
              className="px-2 py-3 text-sm font-semibold text-[#263b36]"
            >
              Log in
            </Link>

            <Link
              href="/register"
              onClick={() => setMenuOpen(false)}
              className="mt-2 bg-[#f4a91f] px-4 py-3 text-center text-sm font-bold text-[#182d29]"
            >
              Get started
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}