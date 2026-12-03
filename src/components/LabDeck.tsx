"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { DateStampToggle, Lab } from "@/components/Lab";
import { PullRefresh } from "@/components/PullRefresh";
import { blobToBase64, deletePhoto, developPhoto, fetchLab, fetchPrivateImage, postSwipe, updateCaption } from "@/lib/api";
import { developBath } from "@/lib/chemistry";
import { readDateStamp, writeDateStamp } from "@/lib/date-stamp";
import { renderDevelopedFrame } from "@/lib/develop-frame";
import { disposableDate } from "@/lib/format";
import { labHomeEmpty, unswipedBaths } from "@/lib/lab-screen";
import { commitSwipe, restoreSwipe, swipeTilt, swipeVerdict, type SwipeUndo, type SwipeVerdict } from "@/lib/lab-swipe";
import { lapseQuip } from "@/lib/quips";
import { ensurePhotoFile, readyPhotoFile, rememberPhotoBlob, shareOrSave } from "@/lib/save";
import type { Chemistry, LabItem, LabState } from "@/lib/types";

type Print = {
  id: string;
  caption: string;
  stamp: string;
  chemistry: Chemistry | null;
  graded: boolean;
  capturedAt: number | null;
  /** The print is on screen. A fresh bath reaches this before it is stored. */
  developed: boolean;
  /** The server already kept this bath. Leaving the tab does not run it again. */
  persisted: boolean;
};

function cardState(item: LabItem, now: number): LabState {
  if (item.labState === "sealed" || item.labState === "developed") return item.labState;
  if (item.labState === "ready" || item.readyAt - now <= 0) return "ready";
  return "developing";
}

function toPrint(item: LabItem): Print {
  const when = new Date(item.capturedAt ?? item.createdAt);
  const stamp = item.dateStamp && Number.isFinite(when.getTime()) ? disposableDate(when) : "";
  const persisted = item.labState === "developed";
  return {
    id: item.id,
    caption: item.caption,
    stamp,
    chemistry: item.chemistry,
    graded: item.graded || persisted,
    capturedAt: item.capturedAt,
    developed: persisted,
    persisted,
  };
}

export function LabDeck({
  revision,
  refresh = 0,
  homeTick = 0,
  onPublished,
  onDeleted,
  onReview,
}: {
  revision: number;
  refresh?: number;
  homeTick?: number;
  onPublished: () => void;
  onDeleted?: () => void;
  /** True while a print can be swiped, including while its caption field is open. */
  onReview?: (active: boolean) => void;
}) {
  const [place, setPlace] = useState<"select" | "swipe" | "darkroom">("select");
  const [readyCount, setReadyCount] = useState(0);
  const [prints, setPrints] = useState<Print[]>([]);
  const [developing, setDeveloping] = useState(0);
  const [developedWaiting, setDevelopedWaiting] = useState(0);
  const [undo, setUndo] = useState<SwipeUndo | null>(null);
  const [held, setHeld] = useState<Print | null>(null);
  const [error, setError] = useState("");
  const [stamp, setStamp] = useState(true);
  const [gradeAttempt, setGradeAttempt] = useState(0);
  const [draft, setDraft] = useState("");
  const [draftId, setDraftId] = useState("");
  const deckRef = useRef<Print[]>([]);
  const readyRef = useRef<Print[]>([]);
  const placeRef = useRef(place);
  const passed = useRef(new Set<string>());
  const posted = useRef(new Set<string>());
  const pinned = useRef(new Set<string>());
  const publishedCount = useRef(0);
  const session = useRef(0);
  const grading = useRef(new Set<string>());
  const previews = useRef(new Map<string, Blob>());
  const stampRef = useRef(true);
  const undoRef = useRef<SwipeUndo | null>(null);
  const heldRef = useRef<Print | null>(null);
  const flightRef = useRef<{ id: string; done: Promise<"posted" | "failed"> } | null>(null);
  const undoing = useRef(false);
  const draftRef = useRef("");
  const onPublishedRef = useRef(onPublished);
  const onDeletedRef = useRef(onDeleted);
  const onReviewRef = useRef(onReview);
  placeRef.current = place;
  onPublishedRef.current = onPublished;
  onDeletedRef.current = onDeleted;
  onReviewRef.current = onReview;

  useLayoutEffect(() => {
    onReviewRef.current?.(place === "swipe");
  }, [place]);

  useLayoutEffect(() => {
    return () => onReviewRef.current?.(false);
  }, []);
  const loadRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    const saved = readDateStamp();
    stampRef.current = saved;
    setStamp(saved);
  }, [place]);

  function toggleStamp() {
    const next = !stampRef.current;
    stampRef.current = next;
    setStamp(next);
    writeDateStamp(next);
  }

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const data = await fetchLab();
        if (stop) return;
        const now = Date.now();
        let soupCount = 0;
        const ready: Print[] = [];
        const byId = new Map(data.photos.map((photo) => [photo.id, photo]));
        for (const photo of data.photos) {
          const state = cardState(photo, now);
          if (state === "developing") soupCount += 1;
          if ((state === "ready" || state === "developed") && !passed.current.has(photo.id) && !posted.current.has(photo.id)) {
            ready.push(toPrint(photo));
          }
        }
        readyRef.current = ready;
        setReadyCount(ready.length);
        setDeveloping(soupCount);
        setDevelopedWaiting(0);
        if (placeRef.current === "swipe") {
          setPrints((current) => {
            const wanted = new Map<string, Print>();
            for (const print of ready) wanted.set(print.id, print);
            for (const row of current) {
              if (passed.current.has(row.id) || posted.current.has(row.id)) continue;
              const photo = byId.get(row.id);
              if (!photo) {
                if (pinned.current.has(row.id)) wanted.set(row.id, row);
                continue;
              }
              pinned.current.delete(row.id);
              const state = cardState(photo, now);
              if (state !== "ready" && state !== "developed") continue;
              const next = toPrint(photo);
              wanted.set(row.id, {
                ...next,
                developed: row.developed || next.developed,
                persisted: row.persisted || next.persisted,
                graded: row.graded || next.graded,
                caption: row.caption,
              });
            }
            const kept = current.filter((row) => wanted.has(row.id)).map((row) => wanted.get(row.id) as Print);
            const seen = new Set(kept.map((row) => row.id));
            const next = [...kept, ...ready.filter((row) => !seen.has(row.id))];
            deckRef.current = next;
            return next;
          });
        }
        setError("");
      } catch (err) {
        if (!stop) setError(err instanceof Error ? err.message : "The lab didn't answer.");
      }
    }
    loadRef.current = load;
    void load();
    const poll = window.setInterval(() => void load(), 4000);
    return () => {
      stop = true;
      window.clearInterval(poll);
    };
  }, [revision, refresh]);

  const homeSeen = useRef<number | null>(null);
  useEffect(() => {
    if (homeSeen.current === null) {
      homeSeen.current = homeTick;
      return;
    }
    if (homeSeen.current === homeTick) return;
    homeSeen.current = homeTick;
    dropUndo();
    session.current += 1;
    publishedCount.current = 0;
    setPlace("select");
    setHeld(null);
    setUndo(null);
  }, [homeTick]);

  function dropUndo() {
    const decision = undoRef.current;
    undoRef.current = null;
    heldRef.current = null;
    if (decision?.verdict !== "pass") return;
    void deletePhoto(decision.id)
      .then(() => onDeletedRef.current?.())
      .catch(() => undefined);
  }

  useEffect(
    () => () => {
      const pending = unswipedBaths(
        [...previews.current.keys()],
        new Set([...passed.current, ...posted.current]),
      );
      for (const id of pending) previews.current.delete(id);
      dropUndo();
    },
    [],
  );

  const top = prints[0] ?? null;
  const topKey = top ? `${top.id}:${top.developed ? "1" : "0"}:${top.persisted ? "1" : "0"}:${gradeAttempt}` : "";
  useEffect(() => {
    if (place !== "swipe" || !top || top.developed) return;
    const frame = top;
    if (grading.current.has(frame.id)) return;
    grading.current.add(frame.id);
    let alive = true;
    setError("");
    // A fresh frame is rendered here and stored only when it is swiped.
    // Leaving the tab drops that render, so the frame develops again later.
    const task = frame.graded
      ? developPhoto(frame.id).then(() => undefined)
      : renderDevelopedFrame(
          { id: frame.id, capturedAt: frame.capturedAt },
          { chemistry: developBath(frame.chemistry), stamp: readDateStamp() },
        ).then((blob) => {
          previews.current.set(frame.id, blob);
        });
    void task
      .then(() => {
        if (!alive) return;
        setPrints((current) => {
          const next = current.map((row) =>
            row.id === frame.id ? { ...row, developed: true, persisted: frame.graded || row.persisted } : row,
          );
          deckRef.current = next;
          return next;
        });
      })
      .catch((err) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : "That frame can't be developed yet.");
      })
      .finally(() => {
        grading.current.delete(frame.id);
      });
    return () => {
      alive = false;
    };
  }, [place, topKey]);

  function putBack(frame: Print, decision: SwipeUndo) {
    pinned.current.add(frame.id);
    passed.current.delete(frame.id);
    posted.current.delete(frame.id);
    const next = restoreSwipe(deckRef.current, frame, decision);
    deckRef.current = next;
    setPrints(next);
    setHeld(null);
    setUndo(null);
    undoRef.current = null;
    heldRef.current = null;
  }

  function commit(verdict: SwipeVerdict) {
    const frame = deckRef.current[0];
    if (!frame || !frame.developed) return;
    const text = verdict === "feed" ? draftRef.current.trim() : frame.caption;
    const current = verdict === "feed" ? { ...frame, caption: text } : frame;
    if (verdict === "feed") {
      const deck = deckRef.current.slice();
      deck[0] = current;
      deckRef.current = deck;
    }
    dropUndo();
    const result = commitSwipe(deckRef.current, verdict);
    if (!result) return;
    pinned.current.delete(current.id);
    deckRef.current = result.deck;
    setPrints(result.deck);
    setHeld(result.frame);
    setUndo(result.undo);
    undoRef.current = result.undo;
    heldRef.current = result.frame;
    if (verdict === "pass") passed.current.add(current.id);
    if (verdict === "feed") posted.current.add(current.id);
    const ticket = session.current;
    const task = (async () => {
      if (!current.persisted) {
        const blob = previews.current.get(current.id);
        if (!blob) throw new Error("That frame can't be developed yet.");
        await developPhoto(current.id, {
          imageBase64: await blobToBase64(blob),
          chemistry: developBath(current.chemistry),
        });
      }
      if (verdict === "feed" && text !== frame.caption.trim()) await updateCaption(current.id, text);
      await postSwipe(current.id, verdict);
    })()
      .then(() => {
        if (ticket === session.current && verdict === "feed") publishedCount.current += 1;
        return "posted" as const;
      })
      .catch((err: unknown) => {
        if (undoRef.current?.id === current.id) {
          passed.current.delete(current.id);
          posted.current.delete(current.id);
          const next = restoreSwipe(deckRef.current, current, result.undo);
          deckRef.current = next;
          setPrints(next);
          setHeld(null);
          setUndo(null);
          undoRef.current = null;
          heldRef.current = null;
          setError(err instanceof Error ? err.message : "That frame stayed put.");
        }
        return "failed" as const;
      });
    flightRef.current = { id: current.id, done: task };
  }

  async function undoSwipe() {
    const decision = undoRef.current;
    const frame = heldRef.current;
    if (!decision || !frame || decision.id !== frame.id || undoing.current) return;
    undoing.current = true;
    undoRef.current = null;
    heldRef.current = null;
    setUndo(null);
    setHeld(null);
    try {
      const pending = flightRef.current;
      const status = pending && pending.id === frame.id ? await pending.done : "posted";
      if (status === "failed") {
        putBack(frame, decision);
        return;
      }
      if (decision.verdict === "pass") {
        await postSwipe(frame.id, "undo-pass");
        passed.current.delete(frame.id);
      } else {
        await postSwipe(frame.id, "undo-feed");
        publishedCount.current = Math.max(0, publishedCount.current - 1);
      }
      putBack(frame, decision);
    } catch (err) {
      undoRef.current = decision;
      heldRef.current = frame;
      setUndo(decision);
      setHeld(frame);
      setError(err instanceof Error ? err.message : "That frame stayed put.");
    } finally {
      undoing.current = false;
    }
  }

  useEffect(() => {
    if (place !== "swipe" || prints.length > 0 || undo || undoing.current) return;
    const published = publishedCount.current > 0;
    publishedCount.current = 0;
    session.current += 1;
    dropUndo();
    setHeld(null);
    setUndo(null);
    setPlace("select");
    if (published) onPublishedRef.current();
  }, [place, prints.length, undo]);

  function openDevelop() {
    dropUndo();
    session.current += 1;
    publishedCount.current = 0;
    const queue = readyRef.current.filter((print) => !passed.current.has(print.id) && !posted.current.has(print.id));
    if (queue.length === 0) return;
    deckRef.current = queue;
    setPrints(queue);
    setHeld(null);
    setUndo(null);
    setError("");
    setPlace("swipe");
  }

  function reloadSwipe() {
    setGradeAttempt((value) => value + 1);
    return loadRef.current();
  }

  const topId = prints[0]?.id ?? "";
  if (topId !== draftId) {
    const nextCaption = prints[0]?.caption ?? "";
    setDraftId(topId);
    setDraft(nextCaption);
    draftRef.current = nextCaption;
  }

  function writeDraft(value: string) {
    draftRef.current = value;
    setDraft(value);
  }

  function postDraft(event: FormEvent) {
    event.preventDefault();
    if (!draftRef.current.trim()) return;
    commit("feed");
  }

  function savePrint(frame: Print) {
    setError("");
    const blob = previews.current.get(frame.id);
    if (blob) rememberPhotoBlob(frame.id, blob);
    const file = readyPhotoFile(frame.id);
    if (file) {
      shareOrSave(file);
      return;
    }
    void ensurePhotoFile(frame.id)
      .then((next) => shareOrSave(next))
      .catch(() => setError("That frame didn't download."));
  }

  if (place === "darkroom") {
    return (
      <Lab
        revision={revision}
        refresh={refresh}
        onPublished={onPublished}
        onDeleted={onDeleted}
        screen="darkroom"
        leading={
          <button type="button" className="ghost back" data-close-darkroom onClick={() => setPlace("select")}>
            ← Frames
          </button>
        }
      />
    );
  }

  if (place === "select") {
    return (
      <PullRefresh
        data-screen="lab"
        data-lab-view="select"
        onRefresh={() => loadRef.current()}
        dock={<DateStampToggle stamp={stamp} onToggle={toggleStamp} />}
      >
        <div className="lab-switch">
          <button type="button" data-open-darkroom onClick={() => setPlace("darkroom")}>
            Darkroom{developing > 0 ? ` · ${developing}` : ""}
          </button>
        </div>
        {error ? <p className="error">{error}</p> : null}
        {readyCount > 0 ? (
          <div className="lab-ready">
            <button className="sealed-frame" type="button" data-develop-ready onClick={openDevelop}>
              <span>Ready to Develop</span>
            </button>
            <p className="lab-ready-count" data-ready-count={readyCount}>
              <span className="time">{readyCount}</span>
              <span>{readyCount === 1 ? "photo is ready" : "photos are ready"}</span>
            </p>
          </div>
        ) : (
          <div className="empty" data-developed-waiting={developedWaiting}>
            <h2>Nothing to develop.</h2>
            <p>{labHomeEmpty(developedWaiting)}</p>
          </div>
        )}
      </PullRefresh>
    );
  }

  const frame = prints[0] ?? null;
  const next = prints[1] ?? null;
  const liveUndo = held && undo && undo.id === held.id ? undo : null;

  return (
    <PullRefresh data-screen="lab" data-lab-view="swipe" onRefresh={reloadSwipe}>
      {error ? <p className="error">{error}</p> : null}
      <div className="lab-swipe" data-live="true" data-lab-swipe={frame ? "print" : "empty"}>
        {frame?.developed ? (
          <button type="button" className="lab-save-mini" data-save-print={frame.id} onClick={() => savePrint(frame)}>
            Save
          </button>
        ) : null}
        {frame ? <LivePrint frame={frame} next={next} preview={previews.current.get(frame.id) ?? null} onCommit={commit} /> : (
          <div className="empty">
            <h2>No photo to swipe.</h2>
            <p>When a photo is ready, Ready to Develop opens it here.</p>
          </div>
        )}
        {frame ? (
          <form className="lab-swipe-caption" onSubmit={postDraft}>
            <input
              className="field"
              maxLength={80}
              placeholder="Caption?"
              aria-label="Caption?"
              data-caption={frame.id}
              value={draft}
              onChange={(event) => writeDraft(event.target.value)}
            />
            {frame.developed && draft.trim() ? (
              <button className="lab-post" type="submit" data-post-caption>
                Post
              </button>
            ) : null}
          </form>
        ) : null}
        {liveUndo ? (
          <button type="button" className="lab-undo-mini" data-undo-action={liveUndo.verdict} onClick={undoSwipe}>
            <span>Undo</span>
          </button>
        ) : null}
      </div>
    </PullRefresh>
  );
}

function LivePrint({
  frame,
  next,
  preview,
  onCommit,
}: {
  frame: Print;
  next: Print | null;
  preview: Blob | null;
  onCommit: (verdict: SwipeVerdict) => void;
}) {
  const wellRef = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const drag = useRef<{ pointer: number; x: number; dx: number } | null>(null);
  const pending = useRef<SwipeVerdict | null>(null);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [flight, setFlight] = useState<number | null>(null);
  const [width, setWidth] = useState(360);
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;
  const locked = !frame.developed;

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    const node = wellRef.current;
    if (!node) return;
    const measure = () => setWidth(node.offsetWidth || 360);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [frame.id, locked]);

  function settle() {
    const verdict = pending.current;
    if (!verdict) return;
    pending.current = null;
    setFlight(null);
    setDx(0);
    onCommitRef.current(verdict);
  }

  function down(event: React.PointerEvent<HTMLDivElement>) {
    if (locked || flight != null) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, x: event.clientX, dx: 0 };
    setDragging(true);
  }

  function move(event: React.PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    current.dx = event.clientX - current.x;
    setDx(current.dx);
  }

  function up(event: React.PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    const verdict = swipeVerdict(current.dx);
    if (!verdict) {
      setDx(0);
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    pending.current = verdict;
    if (reduced) {
      settle();
      return;
    }
    const travel = (wellRef.current?.offsetWidth ?? 360) + 140;
    setFlight(verdict === "feed" ? travel : -travel);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => settle(), 420);
  }

  const shown = flight ?? dx;
  const feedFade = shown > 0 ? Math.min(1, shown / 84) : 0;
  const passFade = shown < 0 ? Math.min(1, -shown / 84) : 0;
  const tilt = swipeTilt(shown, width);
  const label = frame.caption.trim() || "Developed frame";
  return (
    <div className="lab-swipe-stage">
      <div className="lab-swipe-well" ref={wellRef} data-lab-swipe="well">
        {next ? (
          <div className="lab-swipe-next" aria-hidden="true">
            {next.developed ? <Shot id={next.id} alt="" /> : <div className="safelight" />}
          </div>
        ) : (
          <div className="lab-swipe-next lab-swipe-next-soup" aria-hidden="true">
            <div className="safelight" />
          </div>
        )}
        {frame.developed ? (
          <>
            <div
              className="lab-swipe-wash"
              data-side={shown < 0 ? "pass" : "feed"}
              style={{ opacity: Math.max(feedFade, passFade) }}
              aria-hidden="true"
            />
            <div
              className="lab-swipe-card"
              data-dragging={dragging ? "true" : "false"}
              data-flight={flight != null ? "true" : "false"}
              data-frame={frame.id}
              role="group"
              tabIndex={0}
              aria-label={`${label}. Swipe right to send it to the feed. Swipe left to reject it.`}
              style={{ transform: `translate3d(${shown}px, 0, 0) rotate(${tilt}deg) scale(${dragging ? 1.02 : 1})` }}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              onTransitionEnd={(event) => {
                if (event.propertyName !== "transform" || event.target !== event.currentTarget) return;
                if (pending.current) settle();
              }}
              onKeyDown={(event) => {
                if (pending.current || locked) return;
                if (event.key === "ArrowRight") {
                  event.preventDefault();
                  onCommit("feed");
                } else if (event.key === "ArrowLeft") {
                  event.preventDefault();
                  onCommit("pass");
                }
              }}
            >
              <Shot id={frame.id} alt={label} stamp={frame.stamp} blob={preview} />
              <span className="lab-swipe-mark" data-verdict="feed" style={{ opacity: feedFade }} aria-hidden="true">
                Feed
              </span>
              <span className="lab-swipe-mark" data-verdict="pass" style={{ opacity: passFade }} aria-hidden="true">
                Reject
              </span>
            </div>
          </>
        ) : (
          <div className="sealed-frame lab-swipe-pending lab-hold" data-frame={frame.id} data-hold-note={frame.id}>
            <span>Hold, developing</span>
            <p className="lab-hold-quip">{lapseQuip(frame.id)}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Shot({ id, alt, stamp, blob }: { id: string; alt: string; stamp?: string; blob?: Blob | null }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";
    const show = (next: Blob) => {
      if (cancelled) return;
      objectUrl = URL.createObjectURL(next);
      setSrc(objectUrl);
    };
    if (blob) {
      show(blob);
    } else {
      fetchPrivateImage(id)
        .then((next) => show(next))
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, blob]);
  return (
    <div className="lab-swipe-photo" data-live="true">
      {src ? <img src={src} alt={alt} draggable={false} /> : null}
      {stamp ? <span className="lab-swipe-date">{stamp}</span> : null}
    </div>
  );
}
