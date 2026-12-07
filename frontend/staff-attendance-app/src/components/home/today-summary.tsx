
"use client";

import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useToday } from "@/hooks/use-attendance";
import { getErrorMessage } from "@/lib/errors";

export function TodaySummary() {
  const { data: rows, isPending, isError, error, refetch } = useToday();

  if (isError) {
    return (
      <ErrorState
        message={getErrorMessage(error)}
        onRetry={() => refetch()}
      />
    );
  }

  if (isPending || !rows) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {[0, 1, 2].map((index) => (
          <Card key={index} className="min-h-24">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-3 h-8 w-12" />
          </Card>
        ))}
      </div>
    );
  }

  const stats = [
    {
      label: "Clocked in now",
      value: rows.filter((row) => row.status === "clocked_in").length,
    },
    {
      label: "Not in yet",
      value: rows.filter((row) => row.status === "not_in").length,
    },
    {
      label: "Late today",
      value: rows.filter((row) => row.late_minutes > 0).length,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
      {stats.map((stat) => (
        <Card key={stat.label} className="min-h-24">
          <p className="text-sm font-medium text-navy-600">{stat.label}</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-navy-900 sm:text-3xl">
            {stat.value}
          </p>
        </Card>
      ))}
    </div>
  );
}
