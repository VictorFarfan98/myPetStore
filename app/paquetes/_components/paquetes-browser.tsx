"use client";

import { useState, useTransition } from "react";
import type { PaqueteRow } from "@/lib/infrastructure/rpc/types/PaqueteRow";
import type { PaquetesBrowserProps } from "./types/PaquetesBrowserProps";
import { PackageEditor } from "./package-editor";
import { PackageList } from "./package-list";

export function PaquetesBrowser({ packages, customers, services, users, page, pageSize, total }: PaquetesBrowserProps) {
  const [editingPackage, setEditingPackage] = useState<PaqueteRow | null>(null);
  const [editVersion, setEditVersion] = useState(0);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [pending, startTransition] = useTransition();

  return <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
    <PackageList packages={packages} customers={customers} services={services} users={users} page={page} pageSize={pageSize} total={total} pending={pending} startTransition={startTransition} onEdit={(pkg) => { setEditingPackage(pkg); setEditVersion((version) => version + 1); setMessage(null); }} onMessage={setMessage} />
    <PackageEditor key={`${editingPackage?.id ?? "new"}-${editVersion}`} services={services} editingPackage={editingPackage} message={message} pending={pending} startTransition={startTransition} onMessage={setMessage} onClearEditing={() => setEditingPackage(null)} />
  </section>;
}
