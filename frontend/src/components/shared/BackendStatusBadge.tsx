"use client";

import React, { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { fetchBackendLiveness, fetchBackendVersion } from "@/lib/api/health";

export function BackendStatusBadge() {
  const [label, setLabel] = useState<string>("Checking server…");
  const [tone, setTone] = useState<"neutral" | "success" | "warning">("neutral");

  useEffect(() => {
    let active = true;
    async function probe() {
      try {
        const live = await fetchBackendLiveness();
        if (!active) return;
        if (live.success && live.data.status === "alive") {
          const ver = await fetchBackendVersion();
          if (!active) return;
          setLabel(`Server is working, version ${ver.data.version}`);
          setTone("success");
        }
      } catch {
        if (!active) return;
        setLabel("Server not reachable");
        setTone("warning");
      }
    }
    void probe();
    return () => {
      active = false;
    };
  }, []);

  return <Badge tone={tone}>{label}</Badge>;
}
