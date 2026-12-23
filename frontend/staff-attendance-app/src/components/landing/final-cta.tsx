import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function FinalCta() {
  return (
    <section className="bg-[#103f39]">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-7 px-4 py-14 sm:px-6 md:flex-row md:items-center lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.17em] text-[#8ed9c4]">
            Bring your operations together
          </p>

          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.045em] text-white sm:text-4xl">
            Ready to get a clearer view of your workforce?
          </h2>
        </div>

        <Link
          href="/register"
          className="inline-flex min-h-12 shrink-0 items-center gap-2 bg-[#f4ad24] px-5 py-3 text-sm font-bold text-[#17342e] transition hover:bg-[#ffc24d]"
        >
          Get started free
          <ArrowRight size={16} />
        </Link>
      </div>
    </section>
  );
}