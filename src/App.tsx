import { useState, useCallback, useRef, useEffect } from "react";
import "./App.css";
import { useHeartbeatProber } from "./hooks/useHeartbeatProber";

function App() {
  const [intervalMs, setIntervalMs] = useState(1500);
  const [maxMissedBeats, setMaxMissedBeats] = useState(3);
  const [degradedThresholdMs, setDegradedThresholdMs] = useState(800);
  const [timeoutThresholdMs, setTimeoutThresholdMs] = useState(1200);

  const [logs, setLogs] = useState<string[]>([]);
  const consoleRef = useRef<HTMLDivElement>(null);

  const addLog = useCallback((message: string) => {
    const time = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev, `[${time}] ${message}`].slice(-100)); // keep last 100 logs
  }, []);

  // auto scroll logs container ONLY if user is already near the bottom
  useEffect(() => {
    const el = consoleRef.current;
    if (el) {
      const isAtBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
      if (isAtBottom) {
        el.scrollTop = el.scrollHeight;
      }
    }
  }, [logs]);

  const billing = useHeartbeatProber({
    intervalMs,
    maxMissedBeats,
    degradedThresholdMs,
    timeoutThresholdMs,
    nodeName: "Billing API Proxy",
    onLog: addLog,
  });

  const inventory = useHeartbeatProber({
    intervalMs,
    maxMissedBeats,
    degradedThresholdMs,
    timeoutThresholdMs,
    nodeName: "Inventory Proxy",
    onLog: addLog,
  });

  const logistics = useHeartbeatProber({
    intervalMs,
    maxMissedBeats,
    degradedThresholdMs,
    timeoutThresholdMs,
    nodeName: "Logistics Proxy",
    onLog: addLog,
  });

  const nodes = [billing, inventory, logistics];
  const online = nodes.filter((n) => n.status === "ONLINE").length;
  const degraded = nodes.filter((n) => n.status === "DEGRADED").length;
  const dead = nodes.filter((n) => n.status === "DEAD").length;
  const health = Math.round((online / nodes.length) * 100);

  return (
    <main className="app">
      <section className="hero">
        <div>
          <p className="badge">Distributed Systems Lab</p>
          <h1>
            Resilient Microservice
            <br />
            <span>Heartbeat & Probing Monitor</span>
          </h1>
          <p>
            Active heartbeat monitor probes microservice nodes,
            detects timeout windows, and triggers automatic reconnection retries.
          </p>
        </div>

        <div className="config-panel">
          <h2>⚙️ Cluster Configuration</h2>
          <div className="config-group">
            <label>
              <span>Probe Interval:</span>
              <strong>{intervalMs}ms</strong>
            </label>
            <input
              type="range"
              min="500"
              max="5000"
              step="100"
              value={intervalMs}
              onChange={(e) => setIntervalMs(Number(e.target.value))}
            />
          </div>

          <div className="config-group">
            <label>
              <span>Max Missed Beats (DEAD status):</span>
              <strong>{maxMissedBeats} beats</strong>
            </label>
            <input
              type="range"
              min="1"
              max="5"
              step="1"
              value={maxMissedBeats}
              onChange={(e) => setMaxMissedBeats(Number(e.target.value))}
            />
          </div>

          <div className="config-row">
            <div className="config-group">
              <label>
                <span>Degraded Threshold:</span>
                <strong>{degradedThresholdMs}ms</strong>
              </label>
              <input
                type="range"
                min="200"
                max={timeoutThresholdMs - 100}
                step="50"
                value={degradedThresholdMs}
                onChange={(e) => setDegradedThresholdMs(Number(e.target.value))}
              />
            </div>

            <div className="config-group">
              <label>
                <span>Timeout Threshold:</span>
                <strong>{timeoutThresholdMs}ms</strong>
              </label>
              <input
                type="range"
                min={degradedThresholdMs + 100}
                max="3000"
                step="100"
                value={timeoutThresholdMs}
                onChange={(e) => setTimeoutThresholdMs(Number(e.target.value))}
              />
            </div>
          </div>
        </div>
      </section>

      {dead > 0 && (
        <section className="alert">
          <strong>⚠ Network Failure Detected</strong>
          <span>Automatic retry loop is still probing silent nodes...</span>
          <b>● LIVE</b>
        </section>
      )}

      <section className="summary">
        <Summary title="TOTAL NODES" value={nodes.length} icon="⛓️" />
        <Summary title="ONLINE" value={online} icon="◎" variant="ok" />
        <Summary title="DEGRADED" value={degraded} icon="⌁" variant="warn" />
        <Summary title="DEAD" value={dead} icon="×" variant="bad" />
      </section>

      <section className="cards">
        <NodeCard name="Billing API Proxy" ip="10.0.12.5" data={billing} icon="💳" />
        <NodeCard name="Inventory Proxy" ip="10.0.12.6" data={inventory} icon="📦" />
        <NodeCard name="Logistics Proxy" ip="10.0.12.7" data={logistics} icon="🚚" />
      </section>

      <section className="console-section">
        <div className="console-header">
          <h3>📜 Live Event Logs Console</h3>
          <button className="clear-btn" onClick={() => setLogs([])}>Clear Logs</button>
        </div>
        <div ref={consoleRef} className="console-body">
          {logs.length === 0 ? (
            <p className="no-logs">No system events logged yet. Probes running...</p>
          ) : (
            logs.map((logStr, i) => {
              let logClass = "log-info";
              if (logStr.includes("🟢")) logClass = "log-success";
              else if (logStr.includes("🟡") || logStr.includes("⚠️")) logClass = "log-warning";
              else if (logStr.includes("🔴") || logStr.includes("🚨")) logClass = "log-danger";
              else if (logStr.includes("🔄")) logClass = "log-system";

              return (
                <div key={i} className={`log-line ${logClass}`}>
                  {logStr}
                </div>
              );
            })
          )}
        </div>
      </section>

      <footer className="footer">
        <Info title="PROBE INTERVAL" value={`${intervalMs}ms`} icon="↻" />
        <Info title="AUTO RETRY" value="ENABLED" icon="⟳" good />
        <Info title="SYSTEM TIME" value={new Date().toLocaleTimeString()} icon="◷" />
        <Info title="CLUSTER HEALTH" value={`${health}%`} icon="▣" />
      </footer>
    </main>
  );
}

function Summary({
  title,
  value,
  icon,
  variant = "",
}: {
  title: string;
  value: number;
  icon: string;
  variant?: string;
}) {
  return (
    <article className={`summary-card ${variant}`}>
      <div className="summary-icon">{icon}</div>
      <div>
        <p>{title}</p>
        <strong>{value}</strong>
      </div>
    </article>
  );
}

function Info({
  title,
  value,
  icon,
  good,
}: {
  title: string;
  value: string;
  icon: string;
  good?: boolean;
}) {
  return (
    <div className="info">
      <span>{icon}</span>
      <div>
        <p>{title}</p>
        <strong className={good ? "green" : ""}>{value}</strong>
      </div>
    </div>
  );
}

function NodeCard({
  name,
  ip,
  data,
  icon,
}: {
  name: string;
  ip: string;
  data: ReturnType<typeof useHeartbeatProber>;
  icon: string;
}) {
  return (
    <article className={`node ${data.status.toLowerCase()}`}>
      <div className="node-top">
        <div className="node-title">
          <div className="circle-icon">{icon}</div>
          <div>
            <h2>{name}</h2>
            <p>
              <span></span> NODE-MESH • {ip}
            </p>
          </div>
        </div>
        <b>{data.status}</b>
      </div>

      <div className="node-body">
        <div className="metrics">
          <p>• RTT delay: <strong>{data.latency}ms</strong></p>
          <p>• Missed beats: <strong>{data.missedBeats}</strong></p>
          <p>• Heartbeat: <strong>{data.isBeating ? "ACTIVE" : "SILENT"}</strong></p>
          <p>• Last checked: <strong>{data.lastCheckedAt}</strong></p>
        </div>
        <div className="mini-wave"></div>
      </div>

      <div className="timeline-title">HEARTBEAT TIMELINE</div>
      <div className="timeline">
        {data.history.map((beat, i) => (
          <span key={i} className={beat}>
            ⚡
          </span>
        ))}
      </div>

      <div className="actions">
        <button onClick={data.runProbe}>⚡ PROBE</button>
        <button className="fail" onClick={data.failNode}>⚡ FAIL NODE</button>
        <button className="recover" onClick={data.recoverNode}>⚡ RECOVER</button>
      </div>
    </article>
  );
}

export default App;