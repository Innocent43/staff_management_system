
"use client";

import { useState } from "react";
import { Search } from "lucide-react";

import { EmployeeList } from "@/components/employees/employee-list";
import { InviteDialog } from "@/components/employees/invite-dialog";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { MembershipStatus } from "@/types/employee";

const STATUS_FILTERS: { label: string; value: MembershipStatus | "" }[] = [
  { label: "All", value: "" },
  { label: "Active", value: "active" },
  { label: "Invited", value: "invited" },
  { label: "Deactivated", value: "deactivated" },
];

export default function EmployeesPage() {
  const [searchText, setSearchText] = useState("");
  const [status, setStatus] = useState<MembershipStatus | "">("");
  const [page, setPage] = useState(0);

  const search = useDebouncedValue(searchText.trim());

  function handleSearchChange(value: string) {
    setSearchText(value);
    setPage(0);
  }

  function handleStatusChange(value: MembershipStatus | "") {
    setStatus(value);
    setPage(0);
  }

  return (
    <div className="space-y-6">
      {/* Page heading and invite action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-navy-900">
            Employees
          </h1>
          <p className="mt-1 text-sm text-navy-500">
            Manage your team and employee details.
          </p>
        </div>

        <div className="w-full sm:w-auto">
          <InviteDialog />
        </div>
      </div>

      {/* Search and status filter */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-navy-400" />

          <input
            value={searchText}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search by name or email"
            maxLength={100}
            className="w-full rounded-lg border border-navy-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition-colors focus:border-navy-500"
          />
        </div>

        <select
          value={status}
          onChange={(e) =>
            handleStatusChange(e.target.value as MembershipStatus | "")
          }
          className="w-full rounded-lg border border-navy-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-navy-500 sm:w-44"
        >
          {STATUS_FILTERS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      {/* Employee results */}
      <EmployeeList
        search={search}
        status={status}
        page={page}
        onPageChange={setPage}
      />
    </div>
  );
}
