import { useCallback, useEffect, useState } from "react";

import api from "./services/api";

type ConnectionStatus = "checking" | "connected" | "disconnected";
type OverallStatus = "checking" | "healthy" | "unhealthy" | "unavailable";

interface HealthResponse {
  backend: "connected" | "disconnected";
  database: "connected" | "disconnected";
  status: "healthy" | "unhealthy";
}

interface DatabaseTestResponse {
  result: number;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "An unexpected error occurred.";
}

function StatusIndicator({
  label,
  status,
}: {
  label: string;
  status: ConnectionStatus;
}) {
  const text = {
    checking: "Checking",
    connected: "Connected",
    disconnected: "Disconnected",
  }[status];

  return (
    <div className="status-row">
      <dt>{label}</dt>
      <dd className={`status status--${status}`}>
        <span className="status__dot" aria-hidden="true" />
        {text}
      </dd>
    </div>
  );
}

export default function App() {
  const [frontendStatus] = useState<ConnectionStatus>("connected");
  const [backendStatus, setBackendStatus] =
    useState<ConnectionStatus>("checking");
  const [databaseStatus, setDatabaseStatus] =
    useState<ConnectionStatus>("checking");
  const [overallStatus, setOverallStatus] =
    useState<OverallStatus>("checking");
  const [databaseResult, setDatabaseResult] = useState<number | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [databaseError, setDatabaseError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const runChecks = useCallback(async () => {
    setLoading(true);
    setBackendStatus("checking");
    setDatabaseStatus("checking");
    setOverallStatus("checking");
    setDatabaseResult(null);
    setHealthError(null);
    setDatabaseError(null);

    const [healthCheck, databaseCheck] = await Promise.allSettled([
      api.get<HealthResponse>("/health"),
      api.get<DatabaseTestResponse>("/db-test"),
    ]);

    if (healthCheck.status === "fulfilled") {
      const health = healthCheck.value.data;
      setBackendStatus(health.backend);
      setDatabaseStatus(health.database);
      setOverallStatus(health.status);
    } else {
      setBackendStatus("disconnected");
      setDatabaseStatus("disconnected");
      setOverallStatus("unavailable");
      setHealthError(getErrorMessage(healthCheck.reason));
    }

    if (databaseCheck.status === "fulfilled") {
      setDatabaseResult(databaseCheck.value.data.result);
    } else {
      setDatabaseError(getErrorMessage(databaseCheck.reason));
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void runChecks();
  }, [runChecks]);

  return (
    <main className="dashboard">
      <section className="health-card" aria-labelledby="dashboard-title">
        <header className="health-card__header">
          <div>
            <p className="eyebrow">Condux</p>
            <h1 id="dashboard-title">System Health Dashboard</h1>
          </div>
          <span
            className={`overall overall--${overallStatus}`}
            role="status"
          >
            <span className="status__dot" aria-hidden="true" />
            {overallStatus === "checking"
              ? "Checking"
              : overallStatus === "unavailable"
                ? "Unavailable"
                : overallStatus === "healthy"
                  ? "Healthy"
                  : "Unhealthy"}
          </span>
        </header>

        <dl className="status-list">
          <StatusIndicator label="React Frontend" status={frontendStatus} />
          <StatusIndicator label="FastAPI Backend" status={backendStatus} />
          <StatusIndicator
            label="PostgreSQL Database"
            status={databaseStatus}
          />
          <div className="status-row">
            <dt>Database Test</dt>
            <dd className="test-result">
              {databaseResult === null ? "—" : databaseResult}
            </dd>
          </div>
        </dl>

        {(healthError || databaseError) && (
          <div className="error-message" role="alert">
            {healthError && <p>Backend check failed: {healthError}</p>}
            {databaseError && <p>Database test failed: {databaseError}</p>}
          </div>
        )}

        <button
          className="refresh-button"
          type="button"
          onClick={() => void runChecks()}
          disabled={loading}
        >
          {loading ? "Checking…" : "Run checks again"}
        </button>
      </section>
    </main>
  );
}