import {
  BarChart3,
  CalendarDays,
  MapPinned,
  UsersRound,
} from "lucide-react";

const features = [
  {
    icon: CalendarDays,
    number: "01",
    title: "Attendance",
    text: "Keep employee clock-ins, clock-outs and attendance records organised.",
  },
  {
    icon: UsersRound,
    number: "02",
    title: "Employee management",
    text: "Invite your team, manage membership and assign the right access.",
  },
  {
    icon: MapPinned,
    number: "03",
    title: "Workplaces",
    text: "Organise work locations and configure the attendance rules for each one.",
  },
  {
    icon: BarChart3,
    number: "04",
    title: "Reports",
    text: "Review attendance and payroll-related records with clearer reporting.",
  },
];

export default function FeaturesSection() {
  return (
    <section id="features" className="bg-[#f5f7f4]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.17em] text-[#16836f]">
            One connected platform
          </p>

          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.045em] text-[#1b332d] sm:text-4xl">
            Everything you need to manage your team.
          </h2>

          <p className="mt-4 text-base leading-7 text-[#65736c]">
            From daily attendance to employee and workplace management, keep
            the essential parts of workforce operations connected.
          </p>
        </div>

        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, number, title, text }) => (
            <article
              key={number}
              className="border border-[#e1e8e2] bg-white p-6 transition hover:border-[#9bcfc0]"
            >
              <div className="flex items-center justify-between">
                <Icon
                  size={25}
                  strokeWidth={1.7}
                  className="text-[#15977e]"
                />
                <span className="font-display text-sm font-bold text-[#a2b2aa]">
                  {number}
                </span>
              </div>

              <h3 className="mt-8 font-display text-lg font-bold tracking-tight text-[#233b33]">
                {title}
              </h3>

              <p className="mt-2 text-sm leading-6 text-[#718078]">{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}