import Link from "next/link";

export default function LandingFooter() {
  return (
    <footer id="footer" className="border-t border-[#e3eae5] bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-xl font-extrabold tracking-[-0.08em] text-[#14977e]">
            S
          </span>
          <span className="text-lg font-extrabold tracking-[-0.06em] text-[#173b37]">
            Staflo
          </span>
        </Link>

        <nav className="flex flex-wrap gap-x-6 gap-y-3 text-xs font-medium text-[#65736c]">
          <Link href="#features" className="hover:text-[#087765]">
            Features
          </Link>

          <Link href="/pricing" className="hover:text-[#087765]">
            Pricing
          </Link>

          <Link href="/login" className="hover:text-[#087765]">
            Log in
          </Link>

          <Link href="/register" className="hover:text-[#087765]">
            Get started
          </Link>
        </nav>

        <p className="text-xs text-[#87938b]">
          © {new Date().getFullYear()} Staflo. All rights reserved.
        </p>
      </div>
    </footer>
  );
}