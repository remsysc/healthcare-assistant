const CACHEABLE_NAVIGATION_PATHS = new Set([
  "/",
  "/resources",
  "/citizen",
  "/bhw",
  "/professional",
  "/admin",
]);

const SENSITIVE_API_PREFIXES = [
  "/api/v1/auth",
  "/api/v1/patients",
  "/api/v1/admin",
  "/api/v1/consultations",
  "/api/v1/prescriptions",
  "/api/v1/medications",
  "/api/v1/doses",
  "/api/v1/appointments",
  "/api/v1/referrals",
  "/api/v1/notifications",
  "/api/v1/push",
  "/api/internal",
];

export type SwCachePolicy = "RESOURCES_SWR" | "NAVIGATION_NETWORK_FIRST" | "BYPASS";

export function classifySwCachePolicy(
  method: string,
  pathname: string
): SwCachePolicy {
  if (method.toUpperCase() !== "GET") {
    return "BYPASS";
  }

  for (const prefix of SENSITIVE_API_PREFIXES) {
    if (pathname.startsWith(prefix)) {
      return "BYPASS";
    }
  }

  if (pathname === "/api/v1/resources" || pathname.startsWith("/api/v1/resources/")) {
    return "RESOURCES_SWR";
  }

  if (CACHEABLE_NAVIGATION_PATHS.has(pathname)) {
    return "NAVIGATION_NETWORK_FIRST";
  }

  return "BYPASS";
}
