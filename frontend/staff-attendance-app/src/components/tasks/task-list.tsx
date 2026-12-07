
"use client";

import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";

import { DeadlineText, PriorityBadge } from "@/components/tasks/task-badges";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { INPUT_CLASS } from "@/components/ui/field";
import { Pager } from "@/components/ui/pager";
import { Skeleton } from "@/components/ui/skeleton";
import { TableShell } from "@/components/ui/table";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useEmployeeOptions } from "@/hooks/use-employee-options";
import { useTasks } from "@/hooks/use-tasks";
import { pageParams, splitPage } from "@/lib/pagination";
import { PRIORITY_OPTIONS, STATUS_OPTIONS } from "@/lib/tasks";
import type {
  TaskListParams,
  TaskPriority,
  TaskStatus,
} from "@/types/task";

type Filters = {
  searchText: string;
  status: TaskStatus | "";
  priority: TaskPriority | "";
  employeeId: string;
  overdue: boolean;
};

export function TaskList() {
  const { people } = useEmployeeOptions();

  const [filters, setFilters] = useState<Filters>({
    searchText: "",
    status: "",
    priority: "",
    employeeId: "",
    overdue: false,
  });

  const [page, setPage] = useState(0);
  const search = useDebouncedValue(filters.searchText.trim());

  function updateFilters(changes: Partial<Filters>) {
    setFilters((previous) => ({ ...previous, ...changes }));
    setPage(0);
  }

  const params: TaskListParams = {
    search: search || undefined,
    status: filters.status || undefined,
    priority: filters.priority || undefined,
    employee_id: filters.employeeId
      ? Number(filters.employeeId)
      : undefined,
    overdue: filters.overdue || undefined,
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="relative min-w-0 sm:col-span-2 xl:col-span-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-navy-400" />
          <input
            value={filters.searchText}
            onChange={(e) =>
              updateFilters({ searchText: e.target.value })
            }
            placeholder="Search tasks"
            maxLength={100}
            className={`${INPUT_CLASS} pl-9`}
          />
        </div>

        <select
          value={filters.status}
          onChange={(e) =>
            updateFilters({
              status: e.target.value as TaskStatus | "",
            })
          }
          className={INPUT_CLASS}
        >
          <option value="">Any status</option>
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <select
          value={filters.priority}
          onChange={(e) =>
            updateFilters({
              priority: e.target.value as TaskPriority | "",
            })
          }
          className={INPUT_CLASS}
        >
          <option value="">Any priority</option>
          {PRIORITY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <select
          value={filters.employeeId}
          onChange={(e) =>
            updateFilters({ employeeId: e.target.value })
          }
          className={INPUT_CLASS}
        >
          <option value="">Everyone</option>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.user.full_name}
            </option>
          ))}
        </select>

        <label className="flex min-h-11 items-center gap-2 text-sm text-navy-700 sm:col-span-2 xl:col-span-4">
          <input
            type="checkbox"
            checked={filters.overdue}
            onChange={(e) =>
              updateFilters({ overdue: e.target.checked })
            }
          />
          Overdue only
        </label>
      </div>

      <TaskTable
        params={params}
        page={page}
        onPageChange={setPage}
      />
    </div>
  );
}

type TableProps = {
  params: TaskListParams;
  page: number;
  onPageChange: (page: number) => void;
};

function TaskTable({
  params,
  page,
  onPageChange,
}: TableProps) {
  const {
    data,
    error,
    isPending,
    isPlaceholderData,
    refetch,
  } = useTasks({
    ...params,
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
    return <Skeleton className="h-64 w-full" />;
  }

  const { rows, hasNext } = splitPage(data);

  return (
    <div className="space-y-4">
      {rows.length === 0 ? (
        <EmptyState
          title="No tasks found"
          text="Try different filters, or create a new task."
        />
      ) : (
        <>
          {/* Mobile task cards */}
          <div
            className={`space-y-3 md:hidden ${
              isPlaceholderData ? "opacity-60" : ""
            }`}
          >
            {rows.map((task) => {
              const total = task.assignments.length;
              const done = task.assignments.filter(
                (assignment) => assignment.status === "completed",
              ).length;

              return (
                <article
                  key={task.id}
                  className="space-y-3 rounded-xl border border-navy-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/dashboard/tasks/${task.id}`}
                      className="min-w-0 break-words font-semibold text-navy-900 hover:underline"
                    >
                      {task.title}
                    </Link>

                    <PriorityBadge priority={task.priority} />
                  </div>

                  <div className="text-sm text-navy-600">
                    <DeadlineText
                      deadline={task.deadline}
                      finished={total > 0 && done === total}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-navy-100 pt-3">
                    <div>
                      <p className="text-sm font-semibold text-navy-900">
                        {total} {total === 1 ? "employee" : "employees"}
                      </p>
                      <p className="mt-1 text-xs text-navy-500">
                        {done} of {total} completed
                      </p>
                    </div>

                    <AssignmentAvatars
                      assignments={task.assignments}
                    />
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop task table */}
          <div
            className={
              isPlaceholderData ? "hidden opacity-60 md:block" : "hidden md:block"
            }
          >
            <TableShell
              columns={["Task", "Priority", "Deadline", "Assigned to"]}
              dimmed={isPlaceholderData}
            >
              {rows.map((task) => {
                const total = task.assignments.length;
                const done = task.assignments.filter(
                  (assignment) => assignment.status === "completed",
                ).length;

                return (
                  <tr
                    key={task.id}
                    className="border-t border-navy-100"
                  >
                    <td className="max-w-xs px-4 py-3">
                      <Link
                        href={`/dashboard/tasks/${task.id}`}
                        className="break-words font-medium text-navy-900 hover:underline"
                      >
                        {task.title}
                      </Link>
                    </td>

                    <td className="px-4 py-3">
                      <PriorityBadge priority={task.priority} />
                    </td>

                    <td className="px-4 py-3">
                      <DeadlineText
                        deadline={task.deadline}
                        finished={total > 0 && done === total}
                      />
                    </td>

                    <td className="min-w-52 px-4 py-3">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-navy-900">
                            {total}{" "}
                            {total === 1 ? "employee" : "employees"}
                          </span>

                          <span className="text-xs text-navy-500">
                            {done} of {total} done
                          </span>
                        </div>

                        <AssignmentAvatars
                          assignments={task.assignments}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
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

type Assignment = {
  id: number;
  employee_name: string;
  profile_image_url: string | null;
};

function AssignmentAvatars({
  assignments,
}: {
  assignments: Assignment[];
}) {
  if (assignments.length === 0) {
    return (
      <span className="text-xs text-navy-400">
        No assignees
      </span>
    );
  }

  const visibleAssignments = assignments.slice(0, 4);
  const remaining = assignments.length - visibleAssignments.length;

  return (
    <div className="flex min-w-0 items-center">
      <div className="flex items-center -space-x-2">
        {visibleAssignments.map((assignment) => (
          <div
            key={assignment.id}
            title={assignment.employee_name}
            className="rounded-full border-2 border-white"
          >
            <Avatar
              name={assignment.employee_name}
              imageUrl={assignment.profile_image_url}
              size="sm"
            />
          </div>
        ))}
      </div>

      {remaining > 0 && (
        <span className="ml-2 whitespace-nowrap text-xs font-medium text-navy-600">
          +{remaining} more
        </span>
      )}
    </div>
  );
}
