import { useApiHealth } from "../hooks/useApiHealth";

export function LandingPage() {
  const { status, health } = useApiHealth();

  return (
    <section className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        Enqopa Technologies PLC
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
        Efoy Pay <span className="font-normal text-slate-600">(እፎይ ፔይ)</span>
      </h1>
      <p className="mt-3 text-sm text-slate-600">
        Web administration application — temporary development foundation.
        Business modules and final UI will be built in subsequent phases.
      </p>

      <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
        <div className="flex items-center justify-between">
          <span className="font-medium text-slate-700">API Status</span>
          <span className="font-mono text-xs uppercase text-slate-700">
            {status === "checking" && "Checking..."}
            {status === "online" && "Online"}
            {status === "offline" && "Offline (start services/api to connect)"}
          </span>
        </div>
        {health && (
          <div className="mt-2 text-xs text-slate-500">
            Service: {health.service} v{health.version} &middot; DB configured:{" "}
            {health.database.configured ? "yes" : "no"}
          </div>
        )}
      </div>
    </section>
  );
}
