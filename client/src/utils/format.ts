export function formatEtbFromSantim(
  rawSantim: string | number | bigint | null | undefined,
  includeCurrency = true
): string {
  if (rawSantim === null || rawSantim === undefined || rawSantim === "") {
    return includeCurrency ? "0.00 ETB" : "0.00";
  }

  let value: bigint;
  try {
    value = typeof rawSantim === "bigint" ? rawSantim : BigInt(String(rawSantim));
  } catch {
    return includeCurrency ? "0.00 ETB" : "0.00";
  }

  const sign = value < 0n ? "-" : "";
  const abs = value < 0n ? -value : value;
  const birr = abs / 100n;
  const santim = abs % 100n;

  const formattedBirr = birr.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const formattedSantim = santim.toString().padStart(2, "0");

  return includeCurrency
    ? `${sign}${formattedBirr}.${formattedSantim} ETB`
    : `${sign}${formattedBirr}.${formattedSantim}`;
}

export function formatNumber(n: number | null | undefined): string {
  return new Intl.NumberFormat("en-US").format(n ?? 0);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

export function formatBps(bps: number): string {
  return `${(bps / 100).toFixed(2)}%`;
}

export function extractErrorMessage(err: unknown, fallback = "An unexpected error occurred"): string {
  if (typeof err === "object" && err !== null) {
    const maybeAxios = err as {
      response?: { data?: { error?: { message?: string } } };
      message?: string;
    };
    if (maybeAxios.response?.data?.error?.message) {
      return maybeAxios.response.data.error.message;
    }
    if (maybeAxios.message) {
      return maybeAxios.message;
    }
  }
  return fallback;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const escapeCell = (cell: string | number): string => {
    const s = String(cell ?? "");
    if (s.includes(",") || s.includes('"') || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvContent = [headers.map(escapeCell).join(","), ...rows.map((r) => r.map(escapeCell).join(","))].join(
    "\n"
  );
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
