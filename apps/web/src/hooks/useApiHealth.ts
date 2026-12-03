import { useEffect, useState } from "react";
import { fetchApiHealth } from "../services/healthService";
import type { HealthStatus } from "../types/api";

export interface UseApiHealthResult {
  status: "checking" | "online" | "offline";
  health: HealthStatus | null;
}

export function useApiHealth(): UseApiHealthResult {
  const [status, setStatus] = useState<"checking" | "online" | "offline">("checking");
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    let active = true;

    fetchApiHealth()
      .then((data) => {
        if (!active) return;
        setHealth(data);
        setStatus("online");
      })
      .catch(() => {
        if (!active) return;
        setHealth(null);
        setStatus("offline");
      });

    return () => {
      active = false;
    };
  }, []);

  return { status, health };
}
