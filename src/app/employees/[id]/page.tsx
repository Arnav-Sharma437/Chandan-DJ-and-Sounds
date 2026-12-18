import { Suspense } from "react";
import { EmployeeFullProfileClient } from "@/components/employees/EmployeeFullProfileClient";

export const instant = false;

export default async function AdminEmployeeFullProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading employee profile...
        </div>
      }
    >
      <EmployeeFullProfileClient employeeId={id} />
    </Suspense>
  );
}
