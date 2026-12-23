import { Fingerprint, LockKeyhole, MapPin, Users } from "lucide-react";

const items = [
  {
    icon: Users,
    title: "People in one place",
    detail: "Organised employee management",
  },
  {
    icon: MapPin,
    title: "Workplace-aware",
    detail: "Location-based attendance rules",
  },
  {
    icon: Fingerprint,
    title: "Verification options",
    detail: "QR and optional face checks",
  },
  {
    icon: LockKeyhole,
    title: "Role-based access",
    detail: "Access based on responsibilities",
  },
];

export default function TrustStrip() {
  return (
    <section className="border-b border-[#e7ece8] bg-white">
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-7 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        {items.map(({ icon: Icon, title, detail }) => (
          <div key={title} className="flex items-start gap-3">
            <Icon
              size={21}
              strokeWidth={1.8}
              className="mt-0.5 shrink-0 text-[#15977e]"
            />
            <div>
              <p className="text-sm font-bold text-[#263b34]">{title}</p>
              <p className="mt-0.5 text-xs leading-5 text-[#718078]">
                {detail}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}