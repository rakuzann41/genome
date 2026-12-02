"use client";
import dynamic from "next/dynamic";
import { Pause, Play } from "lucide-react";
import {
  Component,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
const Scene = dynamic(() => import("./dna-scene"), { ssr: false });
const motionPreferenceKey = "genome:analysis-motion-v2";
class Boundary extends Component<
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
export function AnalysisDna({
  refBase,
  altBase,
  stage,
}: {
  refBase: string;
  altBase: string;
  stage: string;
}) {
  const [motion, setMotion] = useState(true),
    [failed, setFailed] = useState(false),
    [ready, setReady] = useState(false),
    [retry, setRetry] = useState(0);
  const mark = useCallback(() => setReady(true), []),
    fail = useCallback(() => {
      setFailed(true);
      setReady(false);
    }, []);
  useEffect(() => {
    try {
      setMotion(sessionStorage.getItem(motionPreferenceKey) !== "off");
    } catch {
      /* Animation remains enabled when storage is unavailable. */
    }
  }, []);
  return (
    <div
      className="analysis-theatre"
      data-motion={motion ? "running" : "paused"}
    >
      <div className="analysis-theatre-heading">
        <div>
          <h2>Исследуем изменение ДНК</h2>
          <p role="status">{stage}</p>
        </div>
        <button
          className="analysis-motion-control"
          aria-label={
            motion
              ? "Приостановить анимацию анализа"
              : "Включить анимацию анализа"
          }
          aria-pressed={motion}
          onClick={() => {
            setMotion(!motion);
            try {
              sessionStorage.setItem(
                motionPreferenceKey,
                motion ? "off" : "on",
              );
            } catch {
              /* Keep the control usable without storage. */
            }
          }}
        >
          {motion ? (
            <Pause size={16} aria-hidden="true" />
          ) : (
            <Play size={16} aria-hidden="true" />
          )}
          {motion ? "Приостановить" : "Включить анимацию"}
        </button>
      </div>
      {failed && (
        <div className="analysis-motion-note">
          <span>3D-сцена недоступна</span>. Показана иллюстрация; состояние
          задания обновляется.{" "}
          <button
            className="inline-link"
            onClick={() => {
              setReady(false);
              setFailed(false);
              setMotion(true);
              setRetry((n) => n + 1);
            }}
          >
            Повторить загрузку 3D
          </button>
        </div>
      )}
      <div className="analysis-dna-stage">
        {(motion || ready) && !failed && (
          <Boundary key={retry} onFailure={fail}>
            <Scene
              horizontal
              active={motion}
              mobile={false}
              onReady={mark}
              onFailure={fail}
            />
          </Boundary>
        )}
        {(failed || !ready) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="analysis-static-helix"
            src="/analysis-dna.webp"
            width="1280"
            height="280"
            alt="Горизонтальная двойная спираль ДНК"
          />
        )}
        <div className="dna-scan" aria-hidden="true" />
      </div>
      <div
        className="analysis-sequence"
        aria-label={`Схема замены ${refBase} на ${altBase}`}
      >
        <span>
          REF <b>{refBase}</b>
        </span>
        <span className="scan-base" aria-hidden="true">
          <span>{refBase}</span>
          <span>{altBase}</span>
        </span>
        <span>
          ALT <b>{altBase}</b>
        </span>
      </div>
      <p className="analysis-animation-note">
        Анализ варианта {refBase} → {altBase} из загруженного VCF.
      </p>
    </div>
  );
}
