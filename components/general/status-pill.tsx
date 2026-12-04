import { statusLabels, statusTone } from "@/lib/labels";
import type { AppointmentStatus } from "@/lib/domain/types";
import { Badge } from "@/components/ui/badge";

export function StatusPill({ status }: { status: AppointmentStatus }) {
  return (
    <Badge variant="outline" className={`border-transparent ${statusTone[status]}`}>
      {statusLabels[status]}
    </Badge>
  );
}
