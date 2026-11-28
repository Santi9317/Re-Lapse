"use client";

import { useEffect, useState } from "react";
import {
  FEATURE_WALK,
  SIGNATURE_SAMPLE_MS,
  WALK_SAMPLE_PHOTO,
  labSampleBeat,
  signatureSampleBeat,
  type FeatureWalkStep,
  type LabSampleBeat,
} from "@/lib/walkthrough";

/** A sample frame for this visit. Closing the walk throws the sample away. */
export function FeatureWalk({
  onDone,
  onStep,
  photo = WALK_SAMPLE_PHOTO,
}: {
  onDone: () => void;
  onStep?: (id: FeatureWalkStep["id"]) => void;
  photo?: string;
}) {
  const [index, setIndex] = useState(0);
  const [sampleTick, setSampleTick] = useState(0);
  const step = FEATURE_WALK[index] ?? FEATURE_WALK[0];
  const last = index >= FEATURE_WALK.length - 1;
  const signatureBeat = signatureSampleBeat(sampleTick);
  const labBeat = labSampleBeat(sampleTick);
  const playing = step.id === "signatures" || step.id === "lab";

  useEffect(() => {
    onStep?.(step.id);
  }, [onStep, step.id]);

  useEffect(() => {
    if (!playing) return;
    setSampleTick(0);
    const id = window.setInterval(() => setSampleTick((tick) => tick + 1), SIGNATURE_SAMPLE_MS);
    return () => window.clearInterval(id);
  }, [playing, step.id]);

  function next() {
    if (last) {
      onDone();
      return;
    }
    setIndex((current) => current + 1);
  }

  return (
    <div className="feature-walk" data-feature-walk data-step={step.id} role="dialog" aria-modal="true" aria-label="Feature walkthrough">
      <p className="kicker">{step.kicker}</p>
      <h2>{step.title}</h2>
      <WalkSample stepId={step.id} photo={photo} signatureBeat={signatureBeat} labBeat={labBeat} />
      <p>{step.line}</p>
      <button className="primary" type="button" data-feature-walk-next onClick={next}>
        {last ? "Done" : "Next"}
      </button>
    </div>
  );
}

function WalkSample({
  stepId,
  photo,
  signatureBeat,
  labBeat,
}: {
  stepId: FeatureWalkStep["id"];
  photo: string;
  signatureBeat: ReturnType<typeof signatureSampleBeat>;
  labBeat: LabSampleBeat;
}) {
  if (stepId === "feed") return null;
  if (stepId === "emoji") {
    return (
      <div className="feature-walk-frame" data-sample-photo data-sample-back="false" data-sample-emoji="true">
        <img src={photo} alt="" draggable={false} />
        <span className="feature-walk-emoji" data-unseen="true" aria-hidden="true">
          ✨
        </span>
      </div>
    );
  }
  if (stepId === "signatures") {
    return (
      <div
        className="feature-walk-frame"
        data-sample-photo
        data-sample-back={signatureBeat === "note" ? "true" : "false"}
        data-sample-unread={signatureBeat === "ring" ? "true" : "false"}
        data-signature-beat={signatureBeat}
        aria-hidden="true"
      >
        {signatureBeat === "note" ? (
          <p className="frame-note-text" data-hand="caveat">
            The roof was still warm.
          </p>
        ) : (
          <img src={photo} alt="" draggable={false} />
        )}
      </div>
    );
  }
  if (stepId === "lab") {
    const chip = labBeat === "wait" ? "Waiting" : labBeat === "bath" ? "Daylight or Night" : "Ready";
    return (
      <div className="feature-walk-frame" data-sample-photo data-lab-beat={labBeat} aria-hidden="true">
        <img src={photo} alt="" draggable={false} />
        <p className="feature-walk-chip">{chip}</p>
      </div>
    );
  }
  const chip =
    stepId === "flip"
      ? "Front and back"
      : stepId === "own"
        ? "Your gallery"
        : stepId === "counter"
          ? "400 · 01"
          : stepId === "recap"
            ? "New frames, then the wrap-up"
            : stepId === "keepsakes"
              ? "Gallery"
              : "";
  return (
    <div className="feature-walk-frame" data-sample-photo data-sample-back="false" aria-hidden="true">
      <img src={photo} alt="" draggable={false} />
      {chip ? <p className="feature-walk-chip">{chip}</p> : null}
    </div>
  );
}
