import pkg from "../../../package.json";

export interface HealthSnapshot {
  status: "ok";
  service: string;
  version: string;
  timestamp: string;
}

export function getHealthSnapshot(): HealthSnapshot {
  return {
    status: "ok",
    service: pkg.name,
    version: pkg.version,
    timestamp: new Date().toISOString(),
  };
}
