import { useState, useEffect } from "react";
import FingerprintJS from "@fingerprintjs/fingerprintjs";

interface DeviceFingerprintResult {
  fingerprint: string | null;
  deviceName: string;
  isLoading: boolean;
  error: Error | null;
}

const getDeviceName = (): string => {
  const userAgent = navigator.userAgent;
  let browser = "Unknown Browser";
  let os = "Unknown OS";

  // Detect browser
  if (userAgent.includes("Firefox")) {
    browser = "Firefox";
  } else if (userAgent.includes("SamsungBrowser")) {
    browser = "Samsung Browser";
  } else if (userAgent.includes("Opera") || userAgent.includes("OPR")) {
    browser = "Opera";
  } else if (userAgent.includes("Edge") || userAgent.includes("Edg")) {
    browser = "Edge";
  } else if (userAgent.includes("Chrome")) {
    browser = "Chrome";
  } else if (userAgent.includes("Safari")) {
    browser = "Safari";
  }

  // Detect OS
  if (userAgent.includes("Win")) {
    os = "Windows";
  } else if (userAgent.includes("Mac")) {
    os = "Mac";
  } else if (userAgent.includes("Linux")) {
    os = "Linux";
  } else if (userAgent.includes("Android")) {
    os = "Android";
  } else if (userAgent.includes("iPhone") || userAgent.includes("iPad")) {
    os = "iOS";
  }

  return `${browser} on ${os}`;
};

export const useDeviceFingerprint = (): DeviceFingerprintResult => {
  const [fingerprint, setFingerprint] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const deviceName = getDeviceName();

  useEffect(() => {
    let isMounted = true;

    const generateFingerprint = async () => {
      try {
        const fp = await FingerprintJS.load();
        const result = await fp.get();
        
        if (isMounted) {
          setFingerprint(result.visitorId);
          setIsLoading(false);
        }
      } catch (err) {
        console.error("Failed to generate fingerprint:", err);
        if (isMounted) {
          setError(err instanceof Error ? err : new Error("Failed to generate fingerprint"));
          setIsLoading(false);
        }
      }
    };

    generateFingerprint();

    return () => {
      isMounted = false;
    };
  }, []);

  return { fingerprint, deviceName, isLoading, error };
};
