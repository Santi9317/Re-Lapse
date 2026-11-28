"use client";

import { useEffect, useRef, useState } from "react";
import { adoptSavedProfile, devFlagStored, ensureCamera, fetchConfig, fetchEvents, fetchFeed, fetchLab, joinEvent } from "@/lib/api";
import { openCameraFromTap } from "@/lib/camera";
import {
  CAMERA_BADGE_PERMISSION_KEY,
  appBadgeCount,
  applyAppBadge,
  frameReadyToDevelop,
  timecapsuleOpened,
  watchIosBadgePermission,
} from "@/lib/badge";
import { bannerOpensQuote } from "@/lib/banner-quote";
import { keepsakesHubOpen } from "@/lib/keepsakes-hub";
import { noteFeedLook } from "@/lib/feed-mark";
import { recallNotes } from "@/lib/note-seen";
import { recallStickers } from "@/lib/sticker-seen";
import { restorePhone } from "@/lib/identity";
import { readStorage, writeStorage } from "@/lib/shell";
import { tabTapHomes } from "@/lib/tab-home";
import { FEATURE_WALK, FEATURE_WALK_KEY, featureWalkSeen, walkPhotoSource, walkTab, type FeatureWalkStep } from "@/lib/walkthrough";
import { drawInspiration, type Quote } from "@/lib/quotes";
import { shouldReloadOnPageSignal, shouldReloadOnTabChange, type MainTab } from "@/lib/refresh";
import type { EventRoll, FeedItem, GalleryRoll } from "@/lib/types";
import { Feed } from "@/components/Feed";
import { FeedRecapLive } from "@/components/FeedRecap";
import { FeatureWalk } from "@/components/FeatureWalk";
import { LabDeck } from "@/components/LabDeck";
import { GuestProfile, Profile } from "@/components/Profile";
import { QuoteDialog } from "@/components/QuoteDialog";
import { Rolls } from "@/components/Rolls";
import { ShellPrompts } from "@/components/Shell";
import { JoinGate } from "@/components/JoinGate";
import { ChoosePin } from "@/components/RecoveryPin";
import { Shoot } from "@/components/Shoot";

const LAB_SWIPE_LEDE =
  "Swipe left to reject prints or right to send them to the feed. Add captions if you want, or keep swiping!";

const lede: Record<Exclude<MainTab, "shoot">, string> = {
  lab: "Photos are cooking. Develop when the clock hits zero, or go into the darkroom to adjust the chemistry and optimize filter for Daylight or Night photos.",
  feed: "A frame stays up for a week, then it lapses.",
  rolls: "Put your art in the Gallery it deserves or, open and seal a timecapsule.",
  you: "Set your name, photo, and three emojis. They show on the frames you share.",
};

export function App() {
  const [booted, setBooted] = useState(false);
  const [open, setOpen] = useState(false);
  const [pinChosen, setPinChosen] = useState(false);
  useEffect(() => {
    void restorePhone().finally(() => {
      try {
        void navigator.storage?.persist?.();
      } catch {
        /* persistence is optional */
      }
      setBooted(true);
    });
  }, []);
  useEffect(() => watchIosBadgePermission(CAMERA_BADGE_PERMISSION_KEY), []);
  if (!booted) {
    return (
      <div className="desk">
        <div className="phone">
          <header className="top">
            <h1 className="word">Re-Lapse ✨</h1>
          </header>
          <div className="stage">
            <div className="scroll">
              <p className="fine">Checking the gate.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }
  if (!open) return <JoinGate onOpen={() => setOpen(true)} />;
  if (!pinChosen) return <ChoosePin onReady={() => setPinChosen(true)} />;
  return <CameraDesk />;
}

/** Checked means the Feed list is open. That look catches frames, notes, and pins. */
function catchFeed(photos: FeedItem[], feedVisible: boolean): number {
  const now = Date.now();
  recallStickers({
    storage: localStorage,
    stickers: photos.flatMap((photo) =>
      photo.stickers.map((sticker) => ({
        photoId: photo.id,
        stickerId: sticker.id,
        profileId: sticker.profileId,
        pinnedAt: sticker.pinnedAt,
        mine: sticker.mine,
      })),
    ),
    now,
  });
  recallNotes({
    storage: localStorage,
    notes: photos.flatMap((photo) =>
      photo.comments.map((note) => ({
        photoId: photo.id,
        noteId: note.id,
        createdAt: note.createdAt,
        mine: note.mine,
      })),
    ),
    now,
  });
  return noteFeedLook({
    storage: localStorage,
    photos: photos.map((photo) => ({
      mine: photo.mine,
      addedAt: photo.addedAt,
      notes: photo.comments.map((note) => ({ mine: note.mine, at: note.createdAt })),
      pins: photo.stickers.map((sticker) => ({ mine: sticker.mine, at: sticker.pinnedAt })),
    })),
    feedVisible,
    now,
  }).count;
}

function CameraDesk() {
  const [tab, setTab] = useState<MainTab>("shoot");
  const [keepsakesHub] = useState(() => keepsakesHubOpen(window.location.search));
  const [landed, setLanded] = useState(0);
  const tabNow = useRef<MainTab>("shoot");
  tabNow.current = tab;
  const [armed, setArmed] = useState<EventRoll | null>(null);
  const [galleryRoll, setGalleryRoll] = useState<GalleryRoll | null>(null);
  const [labRevision, setLabRevision] = useState(0);
  const [feedRevision, setFeedRevision] = useState(0);
  const [labCount, setLabCount] = useState(0);
  const [readyFrames, setReadyFrames] = useState<number | null>(null);
  const [unseenPosts, setUnseenPosts] = useState<number | null>(null);
  const [openedCapsules, setOpenedCapsules] = useState<number | null>(null);
  const labReady = (readyFrames ?? 0) > 0;
  const feedFresh = (unseenPosts ?? 0) > 0;
  const badgeCount =
    readyFrames != null && unseenPosts != null && openedCapsules != null
      ? appBadgeCount(readyFrames, unseenPosts, openedCapsules)
      : null;
  const [devTimers, setDevTimers] = useState(false);
  const [tokenReady, setTokenReady] = useState(0);
  const [guestId, setGuestId] = useState<string | null>(null);
  const [focusEventId, setFocusEventId] = useState<string | null>(null);
  const [joinNotice, setJoinNotice] = useState("");
  const [bannerQuote, setBannerQuote] = useState<Quote | null>(null);
  const bannerRef = useRef<HTMLButtonElement>(null);
  const brandRef = useRef<HTMLButtonElement>(null);
  const [recapDone, setRecapDone] = useState(false);
  const [walkOpen, setWalkOpen] = useState(false);
  const [walkStep, setWalkStep] = useState<FeatureWalkStep["id"] | null>(null);
  const [walkSrc, setWalkSrc] = useState<string | null>(null);
  const justTakenRef = useRef<string | null>(null);
  const [homeTick, setHomeTick] = useState(0);
  const [labReview, setLabReview] = useState(false);

  function openBannerQuote() {
    setBannerQuote(drawInspiration(localStorage));
  }

  function closeBannerQuote() {
    setBannerQuote(null);
    const mark = tabNow.current === "shoot" ? brandRef.current : bannerRef.current;
    mark?.focus();
  }

  function chooseTab(next: MainTab) {
    const same = tabTapHomes(tabNow.current, next);
    setGuestId(null);
    // The tap is still a user gesture here. The camera has to start before
    // the effect, or iOS treats the reopen as unprompted.
    if (next === "shoot" && tabNow.current !== "shoot") openCameraFromTap();
    if (same) {
      if (next === "shoot") {
        setArmed(null);
        setGalleryRoll(null);
      }
      if (next === "feed") setRecapDone(true);
      setHomeTick((value) => value + 1);
      return;
    }
    if (shouldReloadOnTabChange(tabNow.current, next)) setLanded((value) => value + 1);
    if (next !== "feed") setRecapDone(false);
    setTab(next);
  }

  function finishWalk() {
    writeStorage(localStorage, FEATURE_WALK_KEY, "seen");
    setWalkOpen(false);
    setWalkStep(null);
  }

  function rememberShot(blob: Blob) {
    const url = URL.createObjectURL(blob);
    const previous = justTakenRef.current;
    justTakenRef.current = url;
    if (previous) URL.revokeObjectURL(previous);
  }

  function openWalk(fromMenu = false) {
    setWalkSrc(walkPhotoSource({ fromMenu, justTaken: justTakenRef.current }));
    setWalkStep(FEATURE_WALK[0].id);
    setWalkOpen(true);
  }

  useEffect(() => {
    void ensureCamera()
      .then(() => adoptSavedProfile())
      .catch(() => undefined)
      .finally(() => setTokenReady((value) => value + 1));
    void fetchConfig().then((config) => setDevTimers(config.devTimers && devFlagStored()));
  }, []);

  useEffect(() => {
    // Coming back onto the open tab reloads its lists. Hiding the page does not stop the camera.
    let shownAt = 0;
    const show = () => {
      if (!shouldReloadOnPageSignal("show")) return;
      const now = Date.now();
      if (now - shownAt < 500) return;
      shownAt = now;
      setLanded((value) => value + 1);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") show();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", show);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", show);
    };
  }, []);

  useEffect(() => {
    if (!bannerOpensQuote(tab)) setBannerQuote(null);
  }, [tab]);

  useEffect(() => {
    if (!featureWalkSeen(readStorage(localStorage, FEATURE_WALK_KEY))) openWalk();
  }, []);

  useEffect(() => {
    if (tokenReady === 0) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("join");
    if (!code) return;
    let stop = false;
    void joinEvent(code)
      .then((event) => {
        if (stop) return;
        params.delete("join");
        const next = params.toString();
        window.history.replaceState(null, "", next ? `/?${next}` : "/");
        setJoinNotice("");
        setFocusEventId(event.id);
        chooseTab("rolls");
      })
      .catch((err: unknown) => {
        if (stop) return;
        params.delete("join");
        const next = params.toString();
        window.history.replaceState(null, "", next ? `/?${next}` : "/");
        setJoinNotice(err instanceof Error ? err.message : "That invite isn't one of ours.");
        chooseTab("rolls");
      });
    return () => {
      stop = true;
    };
  }, [tokenReady]);

  useEffect(() => {
    let stop = false;
    async function pull() {
      try {
        const data = await fetchLab();
        if (stop) return;
        const now = Date.now();
        setLabCount(data.photos.length);
        setReadyFrames(data.photos.filter((photo) => frameReadyToDevelop(photo, now)).length);
      } catch {
        /* the badge can wait */
      }
      try {
        const events = await fetchEvents();
        if (stop) return;
        setOpenedCapsules(events.filter((event) => timecapsuleOpened(event)).length);
      } catch {
        /* the badge can wait */
      }
    }
    void pull();
    const id = window.setInterval(() => void pull(), 8000);
    const onVis = () => {
      if (document.visibilityState === "visible") void pull();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [tokenReady, labRevision, feedRevision, landed]);

  useEffect(() => {
    if (tokenReady === 0 || (tab === "feed" && !guestId)) return;
    let stop = false;
    async function pull() {
      try {
        const data = await fetchFeed();
        if (stop) return;
        setUnseenPosts(catchFeed(data.photos, false));
      } catch {
        /* the badge can wait */
      }
    }
    void pull();
    const id = window.setInterval(() => void pull(), 8000);
    const onVis = () => {
      if (document.visibilityState === "visible") void pull();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [tokenReady, feedRevision, tab, guestId, landed]);

  function sawFeed(photos: FeedItem[]) {
    setUnseenPosts(catchFeed(photos, true));
  }

  useEffect(() => {
    if (badgeCount == null) return;
    let stop = false;
    const paint = () => {
      if (!stop) void applyAppBadge(appBadgeCount(readyFrames ?? 0, unseenPosts ?? 0, openedCapsules ?? 0), navigator);
    };
    paint();
    const onVis = () => {
      if (document.visibilityState === "visible") paint();
    };
    document.addEventListener("visibilitychange", onVis);
    const mode = window.matchMedia("(display-mode: standalone)");
    mode.addEventListener("change", paint);
    return () => {
      stop = true;
      document.removeEventListener("visibilitychange", onVis);
      mode.removeEventListener("change", paint);
    };
  }, [badgeCount, readyFrames, unseenPosts, openedCapsules]);

  return (
    <div className="desk">
      <div
        className={tab === "shoot" && !walkOpen ? "phone" : "phone pin-tabs"}
        data-walk-step={walkOpen ? (walkStep ?? FEATURE_WALK[0].id) : undefined}
        data-walk-tab={walkOpen ? walkTab(walkStep ?? FEATURE_WALK[0].id) : undefined}
      >
        {bannerOpensQuote(tab) ? (
          <header className="top">
            <h1 className="word">
              <button ref={bannerRef} type="button" onClick={openBannerQuote}>
                Re-Lapse ✨
              </button>
            </h1>
            <p className="lede">
              {guestId ? "Their profile, from a frame they shared." : tab === "lab" && labReview ? LAB_SWIPE_LEDE : lede[tab]}
            </p>
          </header>
        ) : null}
        {devTimers ? <p className="devmark">Lab clock</p> : null}
        <div className="stage">
          <div className="shoot-slot" hidden={tab !== "shoot"}>
            <Shoot
              active={tab === "shoot"}
              armed={armed}
              gallery={galleryRoll}
              onDisarm={() => setArmed(null)}
              onLeaveGallery={() => setGalleryRoll(null)}
              onSent={() => {
                setLabRevision((value) => value + 1);
                setLabCount((count) => count + 1);
              }}
              onCaptured={rememberShot}
              onBrand={openBannerQuote}
              brandRef={brandRef}
            />
          </div>
          {tab === "lab" ? (
            <LabDeck
              revision={labRevision}
              refresh={landed}
              homeTick={homeTick}
              onReview={setLabReview}
              onPublished={() => {
                setFeedRevision((value) => value + 1);
                setLabRevision((value) => value + 1);
                chooseTab("feed");
              }}
              onDeleted={() => setLabCount((count) => Math.max(0, count - 1))}
            />
          ) : null}
          {guestId ? (
            <GuestProfile
              id={guestId}
              refresh={landed}
              onBack={() => setGuestId(null)}
              onShootGallery={(gallery) => {
                setArmed(null);
                setGalleryRoll(gallery);
                chooseTab("shoot");
              }}
            />
          ) : (
            <>
              {tab === "feed" && !recapDone ? <FeedRecapLive onDismiss={() => setRecapDone(true)} /> : null}
              {tab === "feed" && recapDone ? (
                <Feed revision={feedRevision} refresh={landed} homeTick={homeTick} onOpenProfile={setGuestId} onSeen={sawFeed} />
              ) : null}
              {tab === "you" ? (
                <Profile
                  revision={feedRevision}
                  refresh={landed}
                  onShootGallery={(gallery) => {
                    setArmed(null);
                    setGalleryRoll(gallery);
                    chooseTab("shoot");
                  }}
                  onFeatureWalk={() => openWalk(true)}
                  onProfileCreated={openWalk}
                  homeTick={homeTick}
                />
              ) : null}
              {tab === "rolls" ? (
                <Rolls
                  hub={keepsakesHub}
                  homeTick={homeTick}
                  revision={feedRevision}
                  refresh={landed}
                  focusEventId={focusEventId}
                  joinNotice={joinNotice}
                  onArm={(event) => {
                    setGalleryRoll(null);
                    setArmed(event);
                    chooseTab("shoot");
                  }}
                  onShootGallery={(gallery) => {
                    setArmed(null);
                    setGalleryRoll(gallery);
                    chooseTab("shoot");
                  }}
                  onOpenProfile={setGuestId}
                  onShared={() => setFeedRevision((value) => value + 1)}
                  onFocusConsumed={() => setFocusEventId(null)}
                />
              ) : null}
            </>
          )}
        </div>
        <nav className="nav">
          {(
            [
              ["shoot", "Shoot", "📸"],
              ["lab", "Lab", "🧪"],
              ["feed", "Feed", "✨"],
              ["rolls", "Keepsakes", "🎞️"],
              ["you", "You", "🪪"],
            ] as const
          ).map(([id, label, emoji]) => (
            <button key={id} type="button" data-nav={id} aria-pressed={tab === id && !guestId} onClick={() => chooseTab(id)}>
              <span className="nav-emoji" aria-hidden="true">{emoji}</span>
              {label}
              {id === "lab" && labReady ? <i className="dot" aria-label="Ready to develop" /> : null}
              {id === "lab" && !labReady && labCount > 0 ? <sup>{labCount}</sup> : null}
              {id === "feed" && feedFresh ? <i className="dot" aria-label="New on the feed" /> : null}
            </button>
          ))}
        </nav>
        {bannerQuote ? <QuoteDialog quote={bannerQuote} onClose={closeBannerQuote} /> : null}
        {walkOpen ? <FeatureWalk onDone={finishWalk} onStep={setWalkStep} photo={walkSrc ?? undefined} /> : null}
        <ShellPrompts />
      </div>
    </div>
  );
}
