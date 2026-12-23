import {
  ArrowUpRight,
  Check,
  Clock3,
  LayoutDashboard,
  MapPin,
  Users,
} from "lucide-react";

const navigation = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Employees", icon: Users },
  { label: "Attendance", icon: Clock3 },
  { label: "Workplaces", icon: MapPin },
];

const attendanceBars = [42, 58, 49, 70, 62, 82, 91];
const days = ["M", "T", "W", "T", "F", "S", "S"];

export default function DashboardPreview() {
  return (
    <div
      id="product-preview"
      className="relative mx-auto w-full max-w-[650px]"
    >
      <div className="overflow-hidden border border-[#d9e3dd] bg-white shadow-[0_24px_70px_rgba(0,0,0,0.22)]">
        <div className="flex min-h-[390px]">
          <aside className="hidden w-[150px] shrink-0 bg-[#103f39] p-4 text-white sm:block">
            <div className="mb-8 flex items-center gap-1.5 text-sm font-extrabold tracking-tight">
              <span className="text-[#48c2a3]">S</span>
              Staflo
            </div>

            <div className="space-y-2">
              {navigation.map(({ label, icon: Icon, active }) => (
                <div
                  key={label}
                  className={`flex items-center gap-2 px-2 py-2 text-[10px] ${
                    active
                      ? "bg-[#168f79] text-white"
                      : "text-[#d0e1dc]"
                  }`}
                >
                  <Icon size={13} />
                  {label}
                </div>
              ))}
            </div>
          </aside>

          <div className="min-w-0 flex-1 p-4 sm:p-5">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] text-[#75837d]">
                  WORKSPACE OVERVIEW
                </p>
                <h3 className="font-display text-lg font-bold tracking-tight text-[#1d332e] sm:text-xl">
                  Dashboard
                </h3>
              </div>

              <span className="border border-[#e2e9e4] px-2 py-1 text-[9px] text-[#68766f]">
                Sample view
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                ["Employees", "120"],
                ["Present", "112"],
                ["Late", "08"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="border border-[#e7ece8] bg-[#fbfcfb] p-2.5 sm:p-3"
                >
                  <p className="text-[9px] text-[#78857e] sm:text-[10px]">
                    {label}
                  </p>
                  <p className="mt-1 font-display text-xl font-bold tracking-tight text-[#1c342e] sm:text-2xl">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-3 border border-[#e7ece8] p-3">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[10px] font-bold text-[#344840]">
                  Attendance activity
                </p>
                <span className="text-[9px] text-[#87928c]">
                  Illustrative
                </span>
              </div>

              <div className="flex h-[105px] items-end gap-2 border-b border-[#e7ece8] px-1">
                {attendanceBars.map((height, index) => (
                  <div
                    key={index}
                    className="flex flex-1 flex-col items-center justify-end gap-1"
                  >
                    <div
                      className="w-full max-w-8 bg-[#15977e]"
                      style={{ height: `${height}%` }}
                    />
                    <span className="text-[8px] text-[#87928c]">
                      {days[index]}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3">
              <p className="mb-2 text-[10px] font-bold text-[#344840]">
                Recent activity
              </p>

              {[
                ["Employee attendance recorded", "Today"],
                ["Workplace check-in received", "Today"],
              ].map(([label, time]) => (
                <div
                  key={label}
                  className="flex items-center justify-between border-t border-[#edf0ed] py-2"
                >
                  <span className="truncate pr-2 text-[9px] text-[#52615a]">
                    {label}
                  </span>
                  <span className="shrink-0 text-[9px] text-[#89958e]">
                    {time}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-4 right-3 flex items-center gap-2 border border-[#dce8df] bg-white px-3 py-2 shadow-lg sm:-right-5">
        <span className="flex h-6 w-6 items-center justify-center bg-[#e7f5ed] text-[#13815e]">
          <Check size={14} />
        </span>
        <span className="text-[10px] font-semibold text-[#30463d]">
          Attendance recorded
        </span>
        <ArrowUpRight size={13} className="text-[#13815e]" />
      </div>
    </div>
  );
}