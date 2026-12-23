import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  QrCode,
} from "lucide-react";

const qrPattern = Array.from({ length: 49 }, (_, index) => index);

const darkQrCells = [
  0, 1, 2, 7, 9, 14, 21, 28, 35, 36, 37, 42, 43, 44,
  6, 13, 20, 27, 34, 41, 48,
];

export default function QRAttendanceSection() {
  return (
    <section id="qr-attendance" className="bg-[#e6f2ec]">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-2 lg:px-8">
        <div className="max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.17em] text-[#16836f]">
            Workplace check-in
          </p>

          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.045em] text-[#1b332d] sm:text-4xl">
            Quick check-ins, with workplace verification.
          </h2>

          <p className="mt-5 text-base leading-7 text-[#5f7068]">
            Employees scan the workplace QR code to record attendance. Staflo
            can check their location against the workplace&apos;s configured
            attendance radius. Face verification is available as an additional
            option when enabled.
          </p>

          <Link
            href="/login"
            className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-[#126e5d] hover:text-[#0b5145]"
          >
            Explore Staflo
            <ArrowRight size={16} />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-[0.8fr_1.2fr] sm:items-center">
          <div className="mx-auto w-full max-w-[210px] border border-[#d0e0d5] bg-white p-4 shadow-sm">
            <div className="mx-auto flex h-10 w-10 items-center justify-center bg-[#e8f5ef] text-[#148b74]">
              <QrCode size={25} />
            </div>

            <p className="mt-3 text-center text-xs font-bold text-[#24443a]">
              Workplace check-in
            </p>

            <div className="mx-auto my-4 grid aspect-square w-full max-w-[150px] grid-cols-7 gap-1 bg-white p-1">
              {qrPattern.map((cell) => (
                <span
                  key={cell}
                  className={
                    darkQrCells.includes(cell) || (cell * 7 + 3) % 5 < 2
                      ? "bg-[#173b34]"
                      : "bg-[#f0f4f0]"
                  }
                />
              ))}
            </div>

            <div className="flex items-center justify-center gap-1 text-[10px] font-semibold text-[#14815f]">
              <CheckCircle2 size={13} />
              Ready to scan
            </div>

            <p className="mt-1 text-center text-[9px] text-[#87938b]">
              Illustrative interface
            </p>
          </div>

          <div className="border border-[#d2e1d6] bg-white p-5">
            <div className="flex items-center gap-2 border-b border-[#e9efea] pb-4">
              <span className="flex h-8 w-8 items-center justify-center bg-[#e8f5ef] text-[#148b74]">
                <MapPin size={16} />
              </span>

              <div>
                <p className="text-xs font-bold text-[#2a4138]">
                  Workplace location
                </p>
                <p className="text-[10px] text-[#849188]">
                  Verification status
                </p>
              </div>
            </div>

            <div className="py-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#718078]">Location check</span>
                <span className="text-xs font-bold text-[#13815e]">
                  Within configured radius
                </span>
              </div>

              <div className="mt-3 h-2 bg-[#e8efea]">
                <div className="h-2 w-[78%] bg-[#15977e]" />
              </div>

              <p className="mt-3 text-[10px] leading-5 text-[#849188]">
                Illustrative preview. Actual verification depends on the
                workplace settings and device location accuracy.
              </p>
            </div>

            <div className="border-t border-[#e9efea] pt-3 text-[10px] font-semibold text-[#385047]">
              Attendance is recorded against the employee&apos;s workplace.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}