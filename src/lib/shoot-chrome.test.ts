import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { COUNTER_FRAMES_LINE, COUNTER_STOCK_LINE, FILM_MARK, FRAME_COUNT_KEY, formatShootCounter } from "./counter-note.ts";

test("the counter names Disposable 400 and the frames this camera has sent", () => {
  assert.equal(FILM_MARK, "400");
  assert.equal(FRAME_COUNT_KEY, "relapse.frames");
  assert.equal(formatShootCounter(0), "400 · 00");
  assert.equal(formatShootCounter(1), "400 · 01");
  assert.equal(formatShootCounter(12), "400 · 12");
  assert.equal(COUNTER_STOCK_LINE, "This is the Disposable 400. The roll never runs out.");
  assert.equal(
    COUNTER_FRAMES_LINE,
    "The number after the dot is how many shots this camera has taken in its lifetime.",
  );
  const note = `${COUNTER_STOCK_LINE} ${COUNTER_FRAMES_LINE}`;
  assert.equal(/RE-LAPSE 400|profile photo|loaded frame|from the shutter/i.test(note), false);
  assert.equal(/iso\b|remaining|exposures left|27/i.test(note), false);
  assert.equal(/\blab\b/i.test(note), false);
});

test("shoot drops the stock label, flips with an emoji, and opens the counter note", () => {
  const shoot = readFileSync(new URL("../components/Shoot.tsx", import.meta.url), "utf8");
  assert.equal(shoot.includes("DISPOSABLE"), false);
  assert.equal(shoot.includes('className="stock"'), false);
  assert.match(shoot, /formatShootCounter\(frames\)/);
  assert.match(shoot, /FRAME_COUNT_KEY/);
  assert.match(shoot, /COUNTER_STOCK_LINE/);
  assert.match(shoot, /COUNTER_FRAMES_LINE/);
  assert.match(shoot, /aria-expanded=\{counterOpen\}/);
  assert.match(shoot, /data-counter-note/);
  assert.match(shoot, /aria-label="Dismiss"/);
  const flip = /className="ghost flip"[\s\S]*?<\/button>/.exec(shoot)?.[0] ?? "";
  assert.match(flip, /aria-label="Flip camera"/);
  assert.match(flip, /<span aria-hidden="true">🔄<\/span>/);
  assert.equal(flip.includes(">Flip<"), false);
  assert.equal(flip.includes("FLIP"), false);
  assert.match(flip, /setFacing\(\(side\) => \(side === "environment" \? "user" : "environment"\)\)/);
  const noteFrame = shoot.slice(shoot.indexOf("function noteFrame"), shoot.indexOf("async function handoff"));
  assert.match(noteFrame, /FRAME_COUNT_KEY/);
  const handoff = shoot.slice(shoot.indexOf("async function handoff"), shoot.indexOf("async function snap"));
  assert.match(handoff, /await sendPhoto\([\s\S]*noteFrame\(\)/);
});

test("the flash button is a little bigger and sits left of the shutter", () => {
  const shoot = readFileSync(new URL("../components/Shoot.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const meta = shoot.slice(shoot.indexOf('className="vf-meta"'), shoot.indexOf("className=\"tape\""));
  assert.equal(meta.includes('className="lamp"'), false);
  const row = shoot.slice(shoot.indexOf('className="shutter-row"'), shoot.indexOf('className="shutter"'));
  assert.match(row, /className="lamp"/);
  assert.match(row, /aria-pressed=\{lamp\}/);
  assert.match(row, /aria-label=\{lamp \? "Flash on" : "Flash off"\}/);
  assert.match(row, /setLamp\(\(on\) => !on\)/);
  assert.match(row, /<FlashMark on=\{lamp\} \/>/);
  const lamp = css.slice(css.indexOf(".lamp {"), css.indexOf(".lamp[aria-pressed"));
  assert.match(lamp, /width:\s*40px/);
  assert.match(lamp, /height:\s*40px/);
  assert.match(shoot, /width="18" height="18"/);
  const controls = shoot.slice(shoot.indexOf('className="shutter-row"'), shoot.indexOf("Load a frame"));
  const shutterAt = controls.indexOf('className="shutter"');
  const flipAt = controls.indexOf('className="ghost flip"');
  assert.ok(shutterAt > controls.indexOf('className="lamp"'));
  assert.ok(flipAt > shutterAt);
  const flipCss = css.slice(css.indexOf(".flip {"), css.indexOf(".shoot-error"));
  assert.match(flipCss, /width:\s*40px/);
  assert.match(flipCss, /height:\s*40px/);
  assert.equal(/position:\s*absolute/.test(flipCss), false);
});
