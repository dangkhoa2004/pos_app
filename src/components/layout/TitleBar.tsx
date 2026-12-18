import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { APP_NAME, isTauriHost } from "@/lib/platform";
import posIcon from "@/assets/pos-icon.png";

/**
 * Custom title bar, as in Nexdo: the window lights sit on the right and the title is centred.
 * The bar is a drag region (data-tauri-drag-region); double-clicking it maximizes.
 */
export function TitleBar({ title = APP_NAME }: { title?: string }) {
  const host = isTauriHost();
  const [maximized, setMaximized] = useState(false);
  const [focused, setFocused] = useState(true);
  const busy = useRef(false);

  useEffect(() => {
    if (!host) return;
    const lifecycle = { disposed: false, stops: [] as (() => void)[] };
    void (async () => {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      const win = getCurrentWindow();
      const stops = [
        await win.onResized(() => {
          void win.isMaximized().then(setMaximized);
        }),
        await win.onFocusChanged(({ payload }) => {
          setFocused(payload);
        }),
      ];
      setMaximized(await win.isMaximized());
      if (lifecycle.disposed) for (const stop of stops) stop();
      else lifecycle.stops = stops;
    })().catch(() => undefined);
    const onPageFocus = () => {
      setFocused(true);
    };
    window.addEventListener("focus", onPageFocus);
    return () => {
      lifecycle.disposed = true;
      for (const stop of lifecycle.stops) stop();
      window.removeEventListener("focus", onPageFocus);
    };
  }, [host]);

  const act = async (kind: "minimize" | "close" | "zoom") => {
    if (!host || busy.current) return;
    busy.current = true;
    const root = document.getElementById("root");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      if (root && !reduceMotion && kind !== "zoom") {
        root.classList.add("window-exit");
        await new Promise<void>((resolve) => window.setTimeout(resolve, 180));
      }
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      const win = getCurrentWindow();
      if (kind === "minimize") await win.minimize();
      else if (kind === "close") await win.close();
      else await win.toggleMaximize();
    } finally {
      root?.classList.remove("window-exit");
      busy.current = false;
    }
  };

  return (
    <header
      className="glass-bar relative flex h-10 shrink-0 items-center px-3.5"
      data-tauri-drag-region
      data-print-hide
    >
      {host ? (
        <TrafficLights
          labels={{
            close: "Đóng",
            minimize: "Thu nhỏ",
            zoom: maximized ? "Khôi phục" : "Phóng to",
          }}
          active={focused}
          onClose={() => act("close")}
          onMinimize={() => act("minimize")}
          onZoom={() => act("zoom")}
        />
      ) : null}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 select-none"
        data-tauri-drag-region
      >
        <img src={posIcon} alt="" className="h-4 w-4" draggable={false} />
        <span className="text-xs font-semibold tracking-wide text-text-secondary">{title}</span>
      </div>
    </header>
  );
}

const LIGHTS = {
  close: { color: "#ff5f57", ring: "#e0443e", glyph: "M3.5 3.5l5 5M8.5 3.5l-5 5" },
  minimize: { color: "#febc2e", ring: "#dea123", glyph: "M3 6h6" },
  zoom: { color: "#28c840", ring: "#1aab29", glyph: "" },
} as const;

function TrafficLights({
  labels,
  active,
  onClose,
  onMinimize,
  onZoom,
}: {
  labels: { close: string; minimize: string; zoom: string };
  active: boolean;
  onClose: () => void;
  onMinimize: () => void;
  onZoom: () => void;
}) {
  const [hover, setHover] = useState(false);
  const lights = [
    ["minimize", onMinimize],
    ["zoom", onZoom],
    ["close", onClose],
  ] as const;
  return (
    <div
      className="relative z-10 ml-auto flex items-center gap-2"
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      {lights.map(([kind, onClick]) => {
        const light = LIGHTS[kind];
        return (
          <button
            key={kind}
            type="button"
            aria-label={labels[kind]}
            title={labels[kind]}
            onClick={onClick}
            className="flex h-3 w-3 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            style={{
              background: active ? light.color : "#c8c8cc",
              boxShadow: `inset 0 0 0 0.5px ${active ? light.ring : "rgba(0,0,0,0.12)"}`,
              opacity: active ? 1 : 0.45,
            }}
          >
            <svg
              viewBox="0 0 12 12"
              className={cn("h-2.5 w-2.5 transition-opacity", hover ? "opacity-100" : "opacity-0")}
              fill="none"
              stroke="rgba(0,0,0,0.55)"
              strokeWidth="1.3"
              strokeLinecap="round"
              aria-hidden
            >
              {kind === "zoom" ? (
                <path d="M3.4 8.6V4.6l4 4zM8.6 3.4v4l-4-4z" fill="rgba(0,0,0,0.55)" stroke="none" />
              ) : (
                <path d={light.glyph} />
              )}
            </svg>
          </button>
        );
      })}
    </div>
  );
}
