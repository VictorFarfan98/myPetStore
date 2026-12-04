import { getAgendaData, normalizeAgendaDate } from "./data";
import nextDynamic from "next/dynamic";

const AgendaCalendar = nextDynamic(() => import("./_components/agenda-calendar").then((module) => module.AgendaCalendar), { loading: () => <div className="h-[42rem] animate-pulse rounded-lg bg-slate-100" /> });

export const dynamic = "force-dynamic";

export default async function AgendaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const initialDate = normalizeAgendaDate(params.date);
  const initialView = params.view === "day" || params.view === "week" || params.view === "month" ? params.view : undefined;
  const branch = typeof params.branch === "string" ? Number(params.branch) : NaN;
  const initialBranchId = Number.isInteger(branch) && branch > 0 ? branch : null;
  // The week includes the selected day, so either layout can render the initial data.
  const data = await getAgendaData({ date: initialDate, view: initialView ?? "week", branchId: initialBranchId });

  return (
    <AgendaCalendar key={`${initialDate}-${initialView ?? "auto"}-${initialBranchId ?? "all"}`} data={data} initialDate={initialDate} initialView={initialView} initialBranchId={initialBranchId} />
  );
}
