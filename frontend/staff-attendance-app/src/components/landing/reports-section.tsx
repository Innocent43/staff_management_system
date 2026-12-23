import { ArrowUpRight } from "lucide-react";

const bars = [42, 58, 49, 70, 62, 82, 91];

export default function ReportsSection() {
  return (
    <section className="bg-white">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
        <div className="order-2 border border-[#e3eae5] bg-[#fbfcfb] p-5 sm:p-7 lg:order-1">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#87938b]">
                Reports preview
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-[#263c34]">
                Attendance overview
              </h3>
            </div>

            <span className="border border-[#e1e8e2] bg-white px-2 py-1 text-[9px] text-[#77847c]">
              Illustrative
            </span>
          </div>

          <div className="mt-7 grid grid-cols-3 gap-2">
            {[
              ["Present", "—"],
              ["Late", "—"],
              ["Absent", "—"],
            ].map(([label, value]) => (
              <div
                key={label}
                className="border border-[#e7ece8] bg-white p-3"
              >
                <p className="text-[10px] text-[#87938b]">{label}</p>
                <p className="mt-1 font-display text-xl font-bold text-[#294238]">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-5 border border-[#e7ece8] bg-white p-4">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-xs font-bold text-[#40554b]">
                Weekly activity pattern
              </p>
              <ArrowUpRight size={15} className="text-[#15977e]" />
            </div>

            <div className="flex h-32 items-end gap-3 border-b border-[#e9efea]">
              {bars.map((height, index) => (
                <div
                  key={index}
                  className="flex h-full flex-1 items-end"
                >
                  <div
                    className="w-full bg-[#15977e]"
                    style={{ height: `${height}%` }}
                  />
                </div>
              ))}
            </div>

            <div className="mt-2 flex justify-between text-[9px] text-[#8a968e]">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                (day) => (
                  <span key={day}>{day}</span>
                ),
              )}
            </div>
          </div>
        </div>

        <div className="order-1 max-w-xl lg:order-2">
          <p className="text-xs font-bold uppercase tracking-[0.17em] text-[#16836f]">
            Workforce visibility
          </p>

          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.045em] text-[#1b332d] sm:text-4xl">
            Turn daily activity into useful information.
          </h2>

          <p className="mt-5 text-base leading-7 text-[#65736c]">
            Review attendance patterns and access the records your business
            needs. Keep attendance and payroll-related information easier to
            understand and manage.
          </p>

          <p className="mt-4 text-xs text-[#87938b]">
            The preview uses illustrative placeholders. Your workspace displays
            your business&apos;s actual records.
          </p>
        </div>
      </div>
    </section>
  );
}