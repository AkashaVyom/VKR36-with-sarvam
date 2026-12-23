"use client";

import React, { useCallback, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import type { Party, PartyKind } from "@/lib/api/commerce";
import { Field, LiveShell, Loaded, Notice, PageHead, errorText, useBusiness, useLoad } from "./shared";

export function PartyForm({
  kind,
  party,
  onClose,
  onSaved,
}: {
  kind: PartyKind;
  party?: Party;
  onClose: () => void;
  onSaved: (party: Party) => void;
}) {
  const { api } = useBusiness();
  const word = kind === "customers" ? "customer" : "supplier";
  const [form, setForm] = useState({
    name: party?.name ?? "",
    phone: party?.phone ?? "",
    city: party?.city ?? "",
    gstin: party?.gstin ?? "",
    address: party?.address ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(isActive: boolean) {
    setBusy(true);
    try {
      const saved = await api.saveParty(kind, { ...form, is_active: isActive }, party?.id);
      onSaved((saved.customer ?? saved.supplier)!);
    } catch (e) {
      setError(errorText(e) === "Request validation failed" ? "Check the phone number and GSTIN." : errorText(e));
      setBusy(false);
    }
  }

  const input = (key: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label}>
      <Input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
    </Field>
  );
  return (
    <Dialog open onClose={onClose} title={party ? `Edit ${party.name}` : `Add ${word}`}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void save(true);
        }}
      >
        {input("name", "Name *", { required: true, autoFocus: true })}
        {input("phone", "Phone", { type: "tel" })}
        {input("city", "Village / town")}
        {input("gstin", "GSTIN", { maxLength: 15 })}
        {input("address", "Address")}
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex justify-end gap-2">
          {party && (
            <Button type="button" variant="ghost" className="mr-auto" disabled={busy} onClick={() => void save(false)}>
              Remove from list
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            Save {word}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function PartyList({ kind }: { kind: PartyKind }) {
  const { api, can } = useBusiness();
  const word = kind === "customers" ? "customer" : "supplier";
  const list = useLoad(useCallback(() => api.parties(kind), [api, kind]));
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<{ party?: Party } | null>(null);
  const rows = useMemo(() => {
    const q = query.toLowerCase();
    return (list.data?.[kind] ?? []).filter((p) => [p.name, p.phone, p.city].some((v) => v?.toLowerCase().includes(q)));
  }, [list.data, kind, query]);
  const columns: ColumnDef<Party>[] = [
    { key: "name", header: "Name", sortable: true },
    { key: "phone", header: "Phone" },
    { key: "city", header: "Village / town", sortable: true },
    { key: "gstin", header: "GSTIN" },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (p) =>
        can(`${kind}.manage`) && (
          <Button size="sm" variant="ghost" onClick={() => setEditing({ party: p })}>
            Edit
          </Button>
        ),
    },
  ];
  return (
    <>
      <PageHead
        title={kind === "customers" ? "Customers" : "Suppliers"}
        hint={kind === "customers" ? "Farmers, dealers and shops you sell to." : "Companies and distributors you buy from."}
      >
        {can(`${kind}.manage`) && (
          <Button size="sm" variant="accent" onClick={() => setEditing({})}>
            <Plus className="h-4 w-4" /> Add {word}
          </Button>
        )}
      </PageHead>
      <Input
        className="max-w-md"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search name, phone or town"
      />
      <Loaded state={list}>
        <DataTable
          data={rows}
          columns={columns}
          pageSize={15}
          emptyTitle={query ? `No matching ${kind}` : `No ${kind} yet`}
          emptyDescription={query ? "Try another name or number." : `Add your first ${word} to get started.`}
        />
      </Loaded>
      {editing && (
        <PartyForm
          kind={kind}
          party={editing.party}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            list.reload();
          }}
        />
      )}
    </>
  );
}

export function LiveParties({ workspaceId, kind }: { workspaceId: string; kind: PartyKind }) {
  return (
    <LiveShell workspaceId={workspaceId}>
      <PartyList kind={kind} />
    </LiveShell>
  );
}
