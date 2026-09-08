import { NextResponse } from "next/server";
import { getHojasData } from "@/app/hojas/data";

export async function GET() {
  const data = await getHojasData({ includeReminderLogs: true });
  return NextResponse.json(data);
}
