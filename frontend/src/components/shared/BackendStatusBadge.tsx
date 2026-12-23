"use client";

import React, { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { fetchBackendLiveness, fetchBackendVersion } from "@/lib/api/health";

export function BackendStatusBadge() {
  const [label, setLabel] = useState<string>("Backend: Offline");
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
          setLabel(`API v${ver.data.version} (${ver.data.environment})`);
          setTone("success");
        }
      } catch {
        if (!active) return;
        setLabel("API: Offline (Local)");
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

