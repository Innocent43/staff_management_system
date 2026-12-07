
import { cn } from "@/lib/cn";

type Tab<T extends string> = {
  value: T;
  label: string;
};

type Props<T extends string> = {
  tabs: Tab<T>[];
  active: T;
  onChange: (value: T) => void;
};

export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
}: Props<T>) {
  return (
    <div className="flex w-full border-b border-navy-200">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          onClick={() => onChange(tab.value)}
          aria-current={active === tab.value ? "page" : undefined}
          className={cn(
            "-mb-px min-w-0 flex-1 border-b-2 px-2 py-3 text-center text-sm font-medium transition-colors sm:px-4",
            active === tab.value
              ? "border-navy-900 text-navy-900"
              : "border-transparent text-navy-500 hover:text-navy-700",
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
