import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import DashboardPreview from "./dashboard-preview";

export default function HeroSection() {
  return (
    <section className="overflow-hidden bg-[#103f39] text-white">
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[0.88fr_1.12fr] lg:gap-10 lg:px-8 lg:py-24">
        <div className="max-w-xl">
          <p className="mb-5 text-xs font-bold uppercase tracking-[0.18em] text-[#8ed9c4]">
            Workforce management, made clear
          </p>

          <h1 className="font-display text-[2.8rem] font-extrabold leading-[1.05] tracking-[-0.055em] sm:text-5xl lg:text-[4.15rem]">
            Know who&apos;s working.{" "}
            <span className="text-[#f4b12b]">Stay in control.</span>
          </h1>

          <p className="mt-6 max-w-lg text-base leading-7 text-[#d3e2dc] sm:text-lg">
            Track attendance, manage your team and keep your workplaces
            organised from one clear workspace.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/register"
              className="inline-flex min-h-12 items-center gap-2 bg-[#f4ad24] px-5 py-3 text-sm font-bold text-[#17342e] transition hover:bg-[#ffc24d]"
            >
              Get started free
              <ArrowRight size={16} />
            </Link>

            <a
              href="#qr-attendance"
              className="inline-flex min-h-12 items-center gap-2 border border-[#8ca9a0] px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              <Play size={14} />
              Explore how it works
            </a>
          </div>

          <p className="mt-5 text-xs text-[#b7cdc5]">
            Set up your business, invite your team and start organising
            attendance.
          </p>
        </div>

        <div className="pt-2 sm:px-3 lg:pt-0">
          <DashboardPreview />
        </div>
      </div>
    </section>
  );
}