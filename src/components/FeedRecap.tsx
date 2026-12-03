"use client";

import { useEffect, useRef, useState } from "react";
import { fetchFeed } from "@/lib/api";
import { FEED_SEEN_KEY, readFeedSeen } from "@/lib/feed-mark";
import {
  buildRecap,
  RECAP_SWIPE_PX,
  recapFlight,
  recapGestureOwns,
  recapHitLine,
  recapSwipe,
  recapTally,
  recapWrap,
  workshopDeck,
  type RecapDeck,
  type RecapHit,
  type RecapPhoto,
  type RecapSource,
} from "@/lib/feed-recap";
import { ago, leavesIn } from "@/lib/format";
import { PrintView } from "@/components/Print";
import { PullRefresh } from "@/components/PullRefresh";
import { readStorage } from "@/lib/shell";
import type { FeedItem, FrameComment, FrameSticker } from "@/lib/types";

const MARK_SLOTS: [number, number][] = [
  [14, 16],
  [78, 84],
  [18, 82],
  [72, 18],
];

function sourceFromFeed(photo: FeedItem): RecapSource {
  return {
    id: photo.id,
    caption: photo.caption,
    image: `/api/photos/${photo.id}/image`,
    name: photo.profileName ?? "",
    emojis: photo.profileEmojis ?? ["", "", ""],
    mine: photo.mine,
    addedAt: photo.addedAt,
    sortAt: photo.sortAt,
    notes: photo.comments.map((note) => ({ mine: note.mine, at: note.createdAt })),
    reactions: photo.stickers.map((sticker) => ({ mine: sticker.mine, at: sticker.pinnedAt, emoji: sticker.emoji })),
  };
}

function PhotoCard({ photo }: { photo: RecapPhoto }) {
  const marks = photo.emojis.filter(Boolean).join("");
  const meta = [ago(photo.addedAt), leavesIn(photo.sortAt)].filter(Boolean).join(" · ");
  return (
    <figure className="print recap-print" data-recap-photo={photo.id}>
      <div className="frame">
        <img src={photo.image} alt={photo.caption || "New frame"} draggable={false} />
        {photo.marks.length > 0 ? (
          <ul className="stickers" aria-hidden="true">
            {photo.marks.slice(0, MARK_SLOTS.length).map((emoji, index) => {
              const slot = MARK_SLOTS[index] ?? [14, 16];
              const tilt = (index % 2 === 0 ? -1 : 1) * (6 + index * 2);
              const place: { top: string; left: string; "--tilt": string } = {
                top: `${slot[0]}%`,
                left: `${slot[1]}%`,
                "--tilt": `${tilt}deg`,
              };
              return (
                <li
                  key={`${emoji}-${index}`}
                  className="sticker"
                  data-unseen="true"
                  data-inert="true"
                  style={place}
                >
                  {emoji}
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
      {photo.caption ? <figcaption className="caption">{photo.caption}</figcaption> : null}
      {photo.name ? (
        <p className="byline">
          <span className="byline-name">{photo.name}</span>
          {marks ? <span className="byline-marks">{marks}</span> : null}
        </p>
      ) : null}
      {meta ? <p className="meta">{meta}</p> : null}
    </figure>
  );
}

function YoursList({
  photos,
  frames,
  onOpen,
  onDone,
}: {
  photos: readonly RecapHit[];
  frames: readonly FeedItem[];
  onOpen: (id: string) => void;
  onDone: () => void;
}) {
  return (
    <div className="recap-list" data-recap-list="true">
      <ul className="recap-yours">
        {photos.map((photo) => {
          const shot = frames.some((frame) => frame.id === photo.id);
          const body = (
            <>
              <img src={photo.image} alt={shot ? "" : photo.caption || "Your photo"} draggable={false} />
              <div>
                <p className="recap-hit-title">{photo.caption || "Your photo"}</p>
                <p className="fine">{recapHitLine(photo.notes, photo.reactions)}</p>
                {photo.marks.length > 0 ? <p className="recap-hit-marks">{photo.marks.join(" ")}</p> : null}
              </div>
            </>
          );
          return (
            <li key={photo.id} data-recap-yours={photo.id}>
              {shot ? (
                <button type="button" className="recap-hit" onClick={() => onOpen(photo.id)}>
                  {body}
                </button>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ul>
      <button className="primary" type="button" data-recap-dismiss="true" onClick={onDone}>
        Open the feed
      </button>
    </div>
  );
}

function RecapFrame({
  item,
  onStickers,
  onComments,
}: {
  item: FeedItem;
  onStickers: (id: string, stickers: FrameSticker[]) => void;
  onComments: (id: string, comments: FrameComment[]) => void;
}) {
  return (
    <div className="recap-live" data-recap-photo={item.id}>
      <PrintView item={item} onStickers={onStickers} onComments={onComments} notes="feed" noteSignal />
    </div>
  );
}

function WrapCard({
  notes,
  reactions,
  onLook,
}: {
  notes: number;
  reactions: number;
  onLook: () => void;
}) {
  const note = recapTally(notes, "note", "notes");
  const reaction = recapTally(reactions, "reaction", "reactions");
  return (
    <div className="recap-wrap" data-recap-wrap="true">
      <p className="kicker">Since you last looked</p>
      <h2>That&apos;s the lot.</h2>
      <ul className="recap-stats">
        <li>
          <span className="recap-num">{note.count}</span>
          <span className="recap-label">{note.label}</span>
        </li>
        <li>
          <span className="recap-num">{reaction.count}</span>
          <span className="recap-label">{reaction.label}</span>
        </li>
      </ul>
      <p className="fine">New notes and new reactions on your photos since you last looked.</p>
      <button className="recap-look" type="button" data-recap-yours-open="true" onClick={onLook}>
        Take a Look
      </button>
    </div>
  );
}

export function FeedRecap({
  deck,
  frames = [],
  source = "sample",
  onDismiss,
}: {
  deck: RecapDeck;
  frames?: readonly FeedItem[];
  source?: "sample" | "live";
  onDismiss: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [shift, setShift] = useState({ x: 0, y: 0 });
  const [motion, setMotion] = useState<"in" | "drag" | "fly" | "back" | "rest">("in");
  const [listOpen, setListOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [shots, setShots] = useState(frames);
  const drag = useRef<{ id: number; x: number; y: number; dx: number; dy: number; blockClick: boolean } | null>(null);
  const pending = useRef<1 | null>(null);
  const flown = useRef(false);
  const timer = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setShots(frames);
  }, [frames]);
  const showWrap = recapWrap(deck);
  const end = showWrap ? deck.photos.length : Math.max(deck.photos.length - 1, 0);
  const onWrap = showWrap && index >= deck.photos.length;
  const photo = onWrap ? null : deck.photos[index];

  useEffect(() => {
    return () => {
      if (timer.current != null) window.clearTimeout(timer.current);
    };
  }, []);

  function finish() {
    if (flown.current) return;
    flown.current = true;
    pending.current = null;
    if (timer.current != null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    if (index >= end) {
      onDismiss();
      return;
    }
    setShift({ x: 0, y: 0 });
    setMotion("rest");
    setIndex((current) => Math.min(end, current + 1));
  }

  function openList() {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
    flown.current = true;
    drag.current = null;
    setShift({ x: 0, y: 0 });
    setMotion("rest");
    setListOpen(true);
  }

  function leave(dx: number, dy: number) {
    flown.current = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      finish();
      return;
    }
    const width = stageRef.current?.offsetWidth ?? 320;
    pending.current = 1;
    setMotion("fly");
    setShift(recapFlight(dx, dy, width + RECAP_SWIPE_PX));
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (pending.current) finish();
    }, 420);
  }

  function onStickers(id: string, stickers: FrameSticker[]) {
    setShots((current) => current.map((frame) => (frame.id === id ? { ...frame, stickers } : frame)));
  }

  function onComments(id: string, comments: FrameComment[]) {
    setShots((current) => current.map((frame) => (frame.id === id ? { ...frame, comments } : frame)));
  }

  function shotFor(id: string): FeedItem | null {
    return shots.find((frame) => frame.id === id) ?? null;
  }

  function swallowClick() {
    const stop = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      window.removeEventListener("click", stop, true);
    };
    window.addEventListener("click", stop, true);
    window.setTimeout(() => window.removeEventListener("click", stop, true), 400);
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || motion === "fly") return;
    if (event.target instanceof Element && recapGestureOwns(event.target)) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0, blockClick: false };
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId || motion === "fly") return;
    current.dx = event.clientX - current.x;
    current.dy = event.clientY - current.y;
    if (Math.hypot(current.dx, current.dy) < 10) return;
    if (!current.blockClick) {
      current.blockClick = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setMotion("drag");
    setShift({ x: current.dx, y: current.dy });
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    if (!current.blockClick) return;
    swallowClick();
    const dir = recapSwipe(current.dx, current.dy);
    if (dir === 0 || onWrap) {
      setMotion("back");
      setShift({ x: 0, y: 0 });
      return;
    }
    leave(current.dx, current.dy);
  }

  function onTransitionEnd(event: React.TransitionEvent<HTMLDivElement>) {
    if (event.propertyName !== "transform" || event.target !== event.currentTarget) return;
    if (pending.current) finish();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (motion === "fly" || onWrap) return;
    const vector =
      event.key === "ArrowLeft"
        ? ([-1, 0] as const)
        : event.key === "ArrowRight"
          ? ([1, 0] as const)
          : event.key === "ArrowUp"
            ? ([0, -1] as const)
            : event.key === "ArrowDown"
              ? ([0, 1] as const)
              : null;
    if (!vector) return;
    event.preventDefault();
    const dir = recapSwipe(vector[0] * (RECAP_SWIPE_PX + 1), vector[1] * (RECAP_SWIPE_PX + 1));
    if (dir === 0) return;
    leave(vector[0], vector[1]);
  }

  const travel = Math.hypot(shift.x, shift.y);
  const tossing = motion === "drag" || motion === "fly";
  const peekIndex = tossing && travel > 12 ? index + 1 : -1;
  const peek =
    peekIndex < 0 || peekIndex > end
      ? null
      : peekIndex === deck.photos.length && showWrap
        ? "wrap"
        : (deck.photos[peekIndex] ?? null);
  const showPeek = (motion === "drag" || motion === "fly") && peek != null;

  return (
    <section
      className="recap"
      data-screen="feed-recap"
      data-recap-step={listOpen ? "list" : onWrap ? "wrap" : "photo"}
      data-recap-source={source}
      aria-label="Artist Recap"
    >
      <div className="recap-head">
        <h2 className="recap-title">Artist Recap</h2>
      </div>
      {listOpen ? (
        openId && shotFor(openId) ? (
          <div className="recap-focus" data-recap-focus={openId}>
            <button className="recap-go" type="button" onClick={() => setOpenId(null)}>
              Back
            </button>
            <RecapFrame item={shotFor(openId) as FeedItem} onStickers={onStickers} onComments={onComments} />
            <button className="primary" type="button" data-recap-dismiss="true" onClick={onDismiss}>
              Open the feed
            </button>
          </div>
        ) : (
          <YoursList photos={deck.yours} frames={shots} onOpen={setOpenId} onDone={onDismiss} />
        )
      ) : (
        <>
      <div
        className="recap-stage"
        ref={stageRef}
        tabIndex={0}
        aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <div className="recap-stack">
          {showPeek ? (
            <div className="recap-card recap-card-under" aria-hidden="true">
              {peek === "wrap" ? (
                <WrapCard notes={deck.notes} reactions={deck.reactions} onLook={openList} />
              ) : peek ? (
                <PhotoCard photo={peek} />
              ) : null}
            </div>
          ) : null}
          <div
            key={index}
            className="recap-card"
            data-settle={motion}
            data-recap-progress={tossing ? "toss" : undefined}
            style={
              motion === "in" || motion === "rest"
                ? undefined
                : {
                    transform: `translate(${shift.x}px, ${shift.y}px) rotate(${Math.max(-9, Math.min(9, shift.x * 0.045 + shift.y * 0.02))}deg)`,
                    opacity: motion === "fly" ? 0.2 : Math.max(0.55, 1 - travel / 420),
                  }
            }
            onTransitionEnd={onTransitionEnd}
          >
            {photo ? (
              shotFor(photo.id) ? (
                <RecapFrame item={shotFor(photo.id) as FeedItem} onStickers={onStickers} onComments={onComments} />
              ) : (
                <PhotoCard photo={photo} />
              )
            ) : showWrap ? (
              <WrapCard notes={deck.notes} reactions={deck.reactions} onLook={openList} />
            ) : null}
          </div>
        </div>
      </div>
        </>
      )}
    </section>
  );
}

/** In front of the feed while `?recap=1` is on. A quiet visit uses the sample story. */
export function FeedRecapWorkshop({ onDismiss }: { onDismiss: () => void }) {
  const [deck, setDeck] = useState<RecapDeck>(() => workshopDeck(Date.now()));
  const [frames, setFrames] = useState<FeedItem[]>([]);
  const [source, setSource] = useState<"sample" | "live">("sample");
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const loadRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const feed = await fetchFeed();
        if (stop) return;
        const seenAt = readFeedSeen(readStorage(localStorage, FEED_SEEN_KEY));
        const live = buildRecap(feed.photos.map(sourceFromFeed), seenAt);
        if (!live) return;
        setFrames(feed.photos);
        setDeck(live);
        setSource("live");
      } catch {
        /* a quiet visit keeps the sample story */
      }
    }
    loadRef.current = load;
    void load();
    return () => {
      stop = true;
    };
  }, []);

  return (
    <PullRefresh scroll={false} onRefresh={() => loadRef.current()}>
      <FeedRecap key={source} deck={deck} frames={frames} source={source} onDismiss={() => onDismissRef.current()} />
    </PullRefresh>
  );
}

/** The real Feed. New frames open the recap. A quiet visit goes straight to the list. */
export function FeedRecapLive({ onDismiss }: { onDismiss: () => void }) {
  const [deck, setDeck] = useState<RecapDeck | null>(null);
  const [frames, setFrames] = useState<FeedItem[]>([]);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const loadRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const feed = await fetchFeed();
        if (stop) return;
        const seenAt = readFeedSeen(readStorage(localStorage, FEED_SEEN_KEY));
        const live = buildRecap(feed.photos.map(sourceFromFeed), seenAt);
        if (!live) {
          onDismissRef.current();
          return;
        }
        setFrames(feed.photos);
        setDeck(live);
      } catch {
        if (!stop) onDismissRef.current();
      }
    }
    loadRef.current = load;
    void load();
    return () => {
      stop = true;
    };
  }, []);

  return (
    <PullRefresh scroll={false} onRefresh={() => loadRef.current()} data-screen="feed-recap">
      {deck ? <FeedRecap deck={deck} frames={frames} source="live" onDismiss={() => onDismissRef.current()} /> : null}
    </PullRefresh>
  );
}
