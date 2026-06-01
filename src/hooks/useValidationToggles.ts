import { useEffect, useState } from "react";
import { useBallStore } from "../stores/ballStore";

export function useValidationToggles() {
  const [showDebug, setShowDebug] = useState(true);
  const [showMarkers, setShowMarkers] = useState(false);
  const [showHistory, setShowHistory] = useState(true);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "d") setShowDebug((v) => !v);
      else if (e.key === "m") setShowMarkers((v) => !v);
      else if (e.key === "h") setShowHistory((v) => !v);
      else if (e.key === "c") useBallStore.getState().clearHistory();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return { showDebug, showMarkers, showHistory };
}
