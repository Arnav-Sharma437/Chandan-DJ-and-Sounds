"use client";

import { useMemo, useState } from "react";
import { FileText, Plus, ShieldCheck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  SearchFilterBar,
} from "@/components/ui";
import { RULES_AND_REGULATIONS } from "@/data/mockData";

export default function RulesRegulationsPage() {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const filtered = useMemo(() => {
    return RULES_AND_REGULATIONS.filter((rule) => {
      const matchesSearch =
        rule.title.toLowerCase().includes(search.toLowerCase()) ||
        rule.summary.toLowerCase().includes(search.toLowerCase());
      const matchesCategory =
        categoryFilter === "ALL" || rule.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [search, categoryFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rules & Regulations"
        description="Standard operating procedures, site conduct, uniform rules, and equipment care policies."
        actions={
          <Button size="sm">
            <Plus className="h-4 w-4" />
            Add Policy
          </Button>
        }
      />

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search policy or penalty..."
        filterValue={categoryFilter}
        onFilterChange={setCategoryFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Attendance", value: "Attendance" },
          { label: "Uniform & Conduct", value: "Uniform & Conduct" },
          { label: "Equipment Care", value: "Equipment Care" },
          { label: "Payments", value: "Payments" },
        ]}
      />

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((rule) => (
          <Card key={rule.id} className="flex flex-col justify-between">
            <CardHeader>
              <div className="mb-2 flex items-center justify-between gap-2">
                <Badge variant="purple">{rule.category}</Badge>
                <FileText className="h-4 w-4 text-muted-foreground" />
              </div>
              <CardTitle>{rule.title}</CardTitle>
              <CardDescription>{rule.summary}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-elevated/70 px-3 py-2 text-xs">
                <ShieldCheck className="h-4 w-4 shrink-0 text-violet-400" />
                <span className="text-muted-foreground">Enforcement:</span>
                <span className="font-medium text-foreground">
                  {rule.penalty}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
