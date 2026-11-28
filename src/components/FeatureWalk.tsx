"use client";

import { useEffect, useState } from "react";
import {
  FEATURE_WALK,
  SIGNATURE_SAMPLE_MS,
  WALK_SAMPLE_PHOTO,
  labReviewBeat,
  signatureSampleBeat,
  walkHighlights,
  type FeatureWalkStep,
  type WalkHighlight,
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
  const reviewBeat = labReviewBeat(sampleTick);
  const playing = step.id === "signatures" || step.id === "review";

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
      <WalkSample stepId={step.id} photo={photo} signatureBeat={signatureBeat} reviewBeat={reviewBeat} />
      <p>{step.line}</p>
      <button className="primary" type="button" data-feature-walk-next onClick={next}>
        {last ? "Done" : "Next"}
      </button>
    </div>
  );
}

function lit(highlights: readonly WalkHighlight[], name: WalkHighlight): "true" | "false" {
  return highlights.includes(name) ? "true" : "false";
}

function WalkSample({
  stepId,
  photo,
  signatureBeat,
  reviewBeat,
}: {
  stepId: FeatureWalkStep["id"];
  photo: string;
  signatureBeat: ReturnType<typeof signatureSampleBeat>;
  reviewBeat: ReturnType<typeof labReviewBeat>;
}) {
  const highlights = walkHighlights(stepId);
  if (stepId === "shoot" || stepId === "flip" || stepId === "own" || stepId === "counter") {
    return <ShootWalkSample photo={photo} highlights={highlights} />;
  }
  if (stepId === "review") return <LabReviewWalkSample photo={photo} beat={reviewBeat} highlights={highlights} />;
  if (stepId === "darkroom") return <DarkroomWalkSample photo={photo} highlights={highlights} />;
  if (stepId === "lab") return <LabWalkSample photo={photo} highlights={highlights} />;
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
  if (stepId === "recap") return <RecapWalkSample photo={photo} highlights={highlights} />;
  if (stepId === "keepsakes") return <KeepsakesWalkSample highlights={highlights} />;
  if (stepId === "galleries") return <GalleriesWalkSample photo={photo} highlights={highlights} />;
  if (stepId === "capsules") return <CapsulesWalkSample highlights={highlights} />;
  return null;
}

function ShootWalkSample({ photo, highlights }: { photo: string; highlights: readonly WalkHighlight[] }) {
  return (
    <div className="feature-walk-shoot" data-sample-photo data-shoot-sample aria-hidden="true">
      <div className="feature-walk-shoot-top">
        <span className="brand">Re-Lapse ✨</span>
        <span className="counter" data-walk-control="counter" data-lit={lit(highlights, "counter")}>
          400 · 01
        </span>
      </div>
      <div className="feature-walk-shoot-finder">
        <img src={photo} alt="" draggable={false} />
      </div>
      <div className="feature-walk-shoot-bottom">
        <div className="shutter-row">
          <span className="lamp-slot" />
          <span className="shutter-housing" data-walk-control="shutter" data-lit={lit(highlights, "shutter")}>
            <span className="shutter" />
          </span>
          <span className="ghost flip" data-walk-control="flip" data-lit={lit(highlights, "flip")}>
            🔄
          </span>
        </div>
        <span className="ghost" data-walk-control="load" data-lit={lit(highlights, "load")}>
          Load a frame
        </span>
      </div>
    </div>
  );
}

function LabReviewWalkSample({
  photo,
  beat,
  highlights,
}: {
  photo: string;
  beat: ReturnType<typeof labReviewBeat>;
  highlights: readonly WalkHighlight[];
}) {
  if (beat === "ready") {
    return (
      <div className="feature-walk-lab" data-sample-photo data-lab-review="ready" aria-hidden="true">
        <p className="feature-walk-switch">Darkroom</p>
        <div className="lab-ready">
          <div className="sealed-frame feature-walk-ready-photo" data-walk-control="ready" data-lit={lit(highlights, "ready")}>
            <img src={photo} alt="" draggable={false} />
            <span>Ready to Develop</span>
          </div>
          <p className="lab-ready-count" data-ready-count="1">
            <span className="time">1</span>
            <span>photo is ready</span>
          </p>
        </div>
      </div>
    );
  }
  const accept = beat === "accept";
  return (
    <div className="feature-walk-lab" data-sample-photo data-lab-review={beat} aria-hidden="true">
      <div className="feature-walk-swipe" data-verdict={accept ? "feed" : "pass"}>
        <img src={photo} alt="" draggable={false} />
        <span className="lab-swipe-mark" data-verdict={accept ? "feed" : "pass"}>
          {accept ? "Feed" : "Reject"}
        </span>
      </div>
      <input className="field" readOnly tabIndex={-1} placeholder="Caption?" aria-label="Caption?" />
    </div>
  );
}

function DarkroomWalkSample({ photo, highlights }: { photo: string; highlights: readonly WalkHighlight[] }) {
  return (
    <div className="feature-walk-lab" data-sample-photo data-darkroom-sample aria-hidden="true">
      <p className="section">Darkroom</p>
      <div className="feature-walk-lab-card">
        <img src={photo} alt="" draggable={false} />
        <div>
          <p className="kicker">In the soup</p>
          <p className="feature-walk-count">12:00</p>
          <div className="feature-walk-bath" data-walk-control="chemistry" data-lit={lit(highlights, "chemistry")}>
            <span>Daylight</span>
            <span>Night</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function LabWalkSample({ photo, highlights }: { photo: string; highlights: readonly WalkHighlight[] }) {
  return (
    <div className="feature-walk-lab" data-sample-photo data-lab-sample aria-hidden="true">
      <p className="feature-walk-switch">Darkroom</p>
      <div className="feature-walk-ready">
        <img src={photo} alt="" draggable={false} />
        <p className="feature-walk-ready-count">
          <span>1</span> photo is ready
        </p>
        <span className="primary" data-walk-control="develop" data-lit={lit(highlights, "develop")}>
          Develop
        </span>
      </div>
    </div>
  );
}

function RecapWalkSample({ photo, highlights }: { photo: string; highlights: readonly WalkHighlight[] }) {
  return (
    <div className="feature-walk-recap" data-sample-photo data-recap-sample aria-hidden="true">
      <p className="recap-title">Artist Recap</p>
      <div className="feature-walk-recap-stage">
        <div className="feature-walk-recap-card" data-walk-control="swipe" data-lit={lit(highlights, "swipe")}>
          <img src={photo} alt="" draggable={false} />
        </div>
        <div className="feature-walk-recap-wrap" data-recap-wrap="true">
          <p className="kicker">Since you last looked</p>
          <p>That&apos;s the lot.</p>
          <p>1 new note · 1 new reaction</p>
        </div>
      </div>
    </div>
  );
}

function KeepsakesWalkSample({ highlights }: { highlights: readonly WalkHighlight[] }) {
  return (
    <div className="keepsakes-hub feature-walk-keepsakes" data-keepsakes-sample aria-hidden="true">
      <button type="button" tabIndex={-1} data-hub="galleries" data-walk-control="galleries" data-lit={lit(highlights, "galleries")}>
        <span className="keepsakes-hub-mark" aria-hidden="true">
          🖼️
        </span>
        <span className="keepsakes-hub-name">Galleries</span>
      </button>
      <button type="button" tabIndex={-1} data-hub="capsules" data-walk-control="capsules" data-lit={lit(highlights, "capsules")}>
        <span className="keepsakes-hub-mark" aria-hidden="true">
          ⏳
        </span>
        <span className="keepsakes-hub-name">Time Capsules</span>
      </button>
    </div>
  );
}

function GalleriesWalkSample({ photo, highlights }: { photo: string; highlights: readonly WalkHighlight[] }) {
  return (
    <div className="feature-walk-pane" data-galleries-sample aria-hidden="true">
      <h2 className="section">Galleries</h2>
      <div className="row">
        <input className="field" readOnly tabIndex={-1} placeholder="Album title" />
        <button className="primary" type="button" tabIndex={-1} data-walk-control="album" data-lit={lit(highlights, "album")}>
          Make
        </button>
      </div>
      <div className="gallery-grid">
        <div className="gallery-card">
          <img className="gallery-cover" src={photo} alt="" draggable={false} />
          <span className="gallery-copy">
            <h3>The roof</h3>
            <p>1 frame</p>
          </span>
        </div>
      </div>
    </div>
  );
}

function CapsulesWalkSample({ highlights }: { highlights: readonly WalkHighlight[] }) {
  return (
    <div className="feature-walk-pane" data-capsules-sample aria-hidden="true">
      <h2 className="section">Timecapsules</h2>
      <input className="field" readOnly tabIndex={-1} placeholder="Timecapsule name" />
      <label className="capsule-start">
        <span>Opens</span>
        <input className="field" readOnly tabIndex={-1} value="Tonight, 8:00 PM" />
      </label>
      <div className="stepper" data-walk-control="window" data-lit={lit(highlights, "window")}>
        <button type="button" tabIndex={-1} aria-label="Shorter timecapsule">
          –
        </button>
        <div className="hours" data-hours="6">
          6<span>hours</span>
        </div>
        <button type="button" tabIndex={-1} aria-label="Longer timecapsule">
          +
        </button>
      </div>
      <p className="fine">Opens tonight. It stays open for 6 hours, then seals for 24 hours.</p>
      <button className="primary" type="button" tabIndex={-1}>
        Start the timecapsule
      </button>
    </div>
  );
}
