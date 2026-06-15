import { useEffect, useRef, useState } from "react";

type HeartbeatStatus = "ONLINE" | "DEGRADED" | "DEAD";
type BeatResult = "success" | "timeout";

export interface ProberConfig {
  intervalMs: number;
  maxMissedBeats: number;
  degradedThresholdMs: number;
  timeoutThresholdMs: number;
  onLog?: (message: string) => void;
  nodeName: string;
}

export function useHeartbeatProber(config: ProberConfig) {
  const { intervalMs, maxMissedBeats, degradedThresholdMs, timeoutThresholdMs, nodeName } = config;

  const [isBeating, setIsBeating] = useState(true);
  const [latency, setLatency] = useState(0);
  const [status, setStatus] = useState<HeartbeatStatus>("ONLINE");
  const [missedBeats, setMissedBeats] = useState(0);
  const [isFailed, setIsFailed] = useState(false);
  const [history, setHistory] = useState<BeatResult[]>(["success"]);
  const [lastCheckedAt, setLastCheckedAt] = useState<string>("Starting...");

  const onLogRef = useRef(config.onLog);
  useEffect(() => {
    onLogRef.current = config.onLog;
  }, [config.onLog]);

  function log(message: string) {
    if (onLogRef.current) {
      onLogRef.current(message);
    }
  }

  function addHistory(result: BeatResult) {
    setHistory((prev) => [...prev.slice(-7), result]);
  }

  function runProbe() {
    const now = new Date().toLocaleTimeString();
    setLastCheckedAt(now);

    let simulatedLatency = 0;
    if (isFailed) {
      // Failed node always times out (above timeoutThresholdMs)
      simulatedLatency = timeoutThresholdMs + Math.floor(Math.random() * 200) + 50;
    } else {
      // 85% healthy, 15% degraded
      const rand = Math.random();
      if (rand < 0.15) {
        // Degraded: between degradedThresholdMs and timeoutThresholdMs
        const diff = timeoutThresholdMs - degradedThresholdMs;
        simulatedLatency = degradedThresholdMs + Math.floor(Math.random() * Math.max(diff, 100));
      } else {
        // Healthy: below degradedThresholdMs
        simulatedLatency = Math.floor(Math.random() * Math.max(degradedThresholdMs - 50, 50)) + 40;
      }
    }

    setLatency(simulatedLatency);

    if (simulatedLatency >= timeoutThresholdMs) {
      addHistory("timeout");
      log(`🟡 [${nodeName}] - Probe timeout! (RTT: ${simulatedLatency}ms >= Threshold: ${timeoutThresholdMs}ms)`);

      setMissedBeats((prev) => {
        const next = prev + 1;

        if (next >= maxMissedBeats) {
          setStatus((currentStatus) => {
            if (currentStatus !== "DEAD") {
              log(`🔴 [${nodeName}] - Node state changed to DEAD (Missed beats: ${next}/${maxMissedBeats})`);
            }
            return "DEAD";
          });
          setIsBeating(false);
        } else {
          setStatus((currentStatus) => {
            if (currentStatus !== "DEGRADED") {
              log(`⚠️ [${nodeName}] - Node state changed to DEGRADED (Missed beats: ${next}/${maxMissedBeats})`);
            }
            return "DEGRADED";
          });
          setIsBeating(true);
        }

        return next;
      });

      return;
    }

    addHistory("success");
    setMissedBeats(0);

    const isDegraded = simulatedLatency >= degradedThresholdMs;
    const nextStatus = isDegraded ? "DEGRADED" : "ONLINE";

    setStatus((currentStatus) => {
      if (currentStatus !== nextStatus) {
        if (nextStatus === "ONLINE") {
          log(`🟢 [${nodeName}] - Node recovered to ONLINE (RTT: ${simulatedLatency}ms)`);
        } else {
          log(`⚠️ [${nodeName}] - Node state changed to DEGRADED (RTT: ${simulatedLatency}ms >= Threshold: ${degradedThresholdMs}ms)`);
        }
      } else {
        if (nextStatus === "ONLINE") {
          log(`🟢 [${nodeName}] - Probe successful (RTT: ${simulatedLatency}ms)`);
        } else {
          log(`⚠️ [${nodeName}] - Probe successful but degraded (RTT: ${simulatedLatency}ms)`);
        }
      }
      return nextStatus;
    });

    setIsBeating(true);
  }

  function failNode() {
    setIsFailed(true);
    log(`🚨 [System] - Force failure triggered for [${nodeName}]`);
  }

  function recoverNode() {
    setIsFailed(false);
    setMissedBeats(0);
    setStatus("ONLINE");
    setIsBeating(true);
    addHistory("success");
    log(`🔄 [System] - Reconnection/Recovery triggered for [${nodeName}]`);
  }

  const runProbeRef = useRef(runProbe);
  useEffect(() => {
    runProbeRef.current = runProbe;
  });

  useEffect(() => {
    runProbeRef.current();

    const id = setInterval(() => {
      runProbeRef.current();
    }, intervalMs);

    return () => clearInterval(id);
  }, [intervalMs]);

  return {
    isBeating,
    latency,
    status,
    missedBeats,
    isFailed,
    history,
    lastCheckedAt,
    runProbe,
    failNode,
    recoverNode,
  };
}