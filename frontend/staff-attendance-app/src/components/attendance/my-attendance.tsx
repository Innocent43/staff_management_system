
"use client";

import { useState } from "react";

import { DateRangeFilter } from "@/components/attendance/date-range-filter";
import { EventTypeBadge } from "@/components/attendance/event-type-badge";
import { EmptyState } from "../ui/empty-state";
import { ErrorState } from "../ui/error-state";
import { Pager } from "@/components/ui/pager";
import { Skeleton } from "../ui/skeleton";
import { TableShell } from "@/components/ui/table";
import { useMyEvents } from "@/hooks/use-attendance-events";
import { useBusinessTimezone } from "@/hooks/use-business-timezone";
import { cn } from "@/lib/cn";
import { daysAgo, toDateInput } from "@/lib/dates";
import { formatDateTime } from "@/lib/format";
import { pageParams, splitPage } from "@/lib/pagination";

export function MyAttendance() {
  const timeZone = useBusinessTimezone();

  const [range, setRange] = useState(() => ({
    from: toDateInput(daysAgo(13), timeZone),
    to: toDateInput(new Date(), timeZone),
  }));
  const [page, setPage] = useState(0);

  return (
    <div className="space-y-4">
      <DateRangeFilter
        from={range.from}
        to={range.to}
        onChange={(from, to) => {
          setRange({ from, to });
          setPage(0);
        }}
      />

      <MyEventsTable
        range={range}
        page={page}
        onPageChange={setPage}
      />
    </div>
  );
}

type TableProps = {
  range: { from: string; to: string };
  page: number;
  onPageChange: (page: number) => void;
};

function MyEventsTable({ range, page, onPageChange }: TableProps) {
  const timeZone = useBusinessTimezone();

  const { data, error, isPending, isPlaceholderData, refetch } =
    useMyEvents({
      date_from: range.from,
      date_to: range.to,
      ...pageParams(page),
    });

  if (error) {
    return (
      <ErrorState
        message={error.message}
        onRetry={() => refetch()}
      />
    );
  }

  if (isPending) {
    return <Skeleton className="h-48 w-full" />;
  }

  const { rows, hasNext } = splitPage(data);

  return (
    <div className="space-y-4">
      {rows.length === 0 ? (
        <EmptyState
          title="No records"
          text="Nothing recorded in this period."
        />
      ) : (
        <>
          {/* Mobile attendance cards */}
          <div
            className={cn(
              "space-y-3 md:hidden",
              isPlaceholderData && "opacity-60",
            )}
          >
            {rows.map((event) => (
              <article
                key={event.id}
                className="space-y-3 rounded-xl border border-navy-200 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide text-navy-500">
                      Date and time
                    </p>

                    <p
                      className={cn(
                        "mt-1 text-sm font-semibold text-navy-900",
                        event.is_voided && "line-through opacity-60",
                      )}
                    >
                      {formatDateTime(event.occurred_at, timeZone)}
                    </p>
                  </div>

                  {event.is_voided && (
                    <span className="shrink-0 rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700">
                      Voided
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-navy-100 pt-3">
                  <div>
                    <p className="mb-1 text-xs text-navy-500">Type</p>
                    <EventTypeBadge type={event.event_type} />
                  </div>

                  <div>
                    <p className="mb-1 text-xs text-navy-500">Source</p>
                    <span className="text-sm font-medium text-navy-800">
                      {event.source === "qr" ? "QR" : "Manual"}
                    </span>
                  </div>
                </div>

                <div className="border-t border-navy-100 pt-3">
                  <p className="text-xs font-medium text-navy-500">
                    Note
                  </p>
                  <p className="mt-1 break-words text-sm text-navy-700">
                    {event.note || "-"}
                  </p>
                </div>
              </article>
            ))}
          </div>

          {/* Desktop attendance table */}
          <div
            className={cn(
              "hidden md:block",
              isPlaceholderData && "opacity-60",
            )}
          >
            <TableShell
              columns={["Time", "Type", "Source", "Note"]}
              dimmed={isPlaceholderData}
            >
              {rows.map((event) => (
                <tr key={event.id} className="border-t border-navy-100">
                  <td
                    className={cn(
                      "px-4 py-3",
                      event.is_voided && "line-through opacity-60",
                    )}
                  >
                    {formatDateTime(event.occurred_at, timeZone)}
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <EventTypeBadge type={event.event_type} />

                      {event.is_voided && (
                        <span className="rounded bg-red-100 px-2 py-0.5 text-xs text-red-700">
                          Voided
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    {event.source === "qr" ? "QR" : "Manual"}
                  </td>

                  <td className="px-4 py-3 text-navy-600">
                    {event.note ?? "-"}
                  </td>
                </tr>
              ))}
            </TableShell>
          </div>
        </>
      )}

      <Pager
        page={page}
        hasNext={hasNext}
        onChange={onPageChange}
      />
    </div>
  );
}
