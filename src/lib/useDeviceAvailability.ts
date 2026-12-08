"use client";

import { useEffect, useState } from "react";
import { deviceAvailability, type DeviceAvailability } from "./deviceModel";

/** Whether this browser can run Chrome's built-in model. Null until checked, which only the browser can do. */
export function useDeviceAvailability(): DeviceAvailability | null {
  const [availability, setAvailability] = useState<DeviceAvailability | null>(null);
  useEffect(() => {
    let live = true;
    void deviceAvailability().then((value) => {
      if (live) setAvailability(value);
    });
    return () => {
      live = false;
    };
  }, []);
  return availability;
}
