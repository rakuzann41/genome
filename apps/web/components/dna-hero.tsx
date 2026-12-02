"use client";
import { useI18n } from "@/components/locale-provider";

import dynamic from "next/dynamic";
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Pause, Play } from "lucide-react";

const DnaScene = dynamic(() => import("./dna-scene"), { ssr: false });

class SceneBoundary extends Component<
  { children: ReactNode; onFailure: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function DnaHero() {
  const { t: tr } = useI18n();
  const container = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(true);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [supported, setSupported] = useState(true);
  const [retry, setRetry] = useState(0);
  const fail = useCallback(() => {
    setEnabled(false);
    setReady(false);
  }, []);
  const markReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    const narrow = matchMedia("(max-width: 760px)");
    const update = () => {
      setMobile(narrow.matches);
      try {
        const probe = document.createElement("canvas");
        const context = probe.getContext("webgl2");
        setSupported(Boolean(context));
        setEnabled(Boolean(context));
        context?.getExtension("WEBGL_lose_context")?.loseContext();
      } catch {
        setEnabled(false);
      }
    };
    update();
    narrow.addEventListener("change", update);
    let intersects = true;
    const sync = () => setVisible(intersects && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      intersects = entry.isIntersecting;
      sync();
    });
    if (container.current) observer.observe(container.current);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      narrow.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [retry]);

  return (
    <div className="dna-stage" ref={container} data-scene-ready={ready}>
      {/* A same-scene WebP poster remains available before JavaScript and on WebGL failure. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={`dna-poster ${ready && enabled ? "poster-hidden" : ""}`}
        src="/dna-poster.webp"
        width="1600"
        height="1000"
        alt={tr("Диагональная двойная спираль ДНК")}
        fetchPriority="high"
      />
      {enabled && (
        <SceneBoundary key={retry} onFailure={fail}>
          <DnaScene
            key={mobile ? "mobile" : "desktop"}
            active={visible && !paused}
            onReady={markReady}
            onFailure={fail}
            mobile={mobile}
          />
        </SceneBoundary>
      )}
      {enabled && ready && (
        <button
          className="scene-control"
          onClick={() => setPaused(!paused)}
          aria-label={tr(
            paused ? "Продолжить вращение" : "Остановить вращение",
          )}
          aria-pressed={paused}
        >
          {paused ? (
            <Play size={16} aria-hidden="true" />
          ) : (
            <Pause size={16} aria-hidden="true" />
          )}
          <span>{tr(paused ? "Продолжить" : "Остановить")}</span>
        </button>
      )}
      {!enabled && supported && (
        <button
          className="scene-control"
          onClick={() => {
            setRetry((value) => value + 1);
          }}
          aria-label={tr("Включить анимацию ДНК")}
        >
          <Play size={16} aria-hidden="true" />
          <span>{tr("Включить анимацию")}</span>
        </button>
      )}
      {!supported && (
        <p className="scene-unavailable">
          {tr("3D недоступно в этом браузере. Показана иллюстрация ДНК.")}
        </p>
      )}
    </div>
  );
}
