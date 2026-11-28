import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { sql } from "@/lib/db";
import { cameraProof } from "@/server/quota";
import { createPhoto, listLab } from "@/server/store";

const JPEG =
  "/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYwLjMxLjEwMgD/2wBDAAgQEBMQExYWFhYWFhoYGhsbGxoaGhobGxsdHR0iIiIdHR0bGx0dICAiIiUmJSMjIiMmJigoKDAwLi44ODpFRVP/xABNAAEBAAAAAAAAAAAAAAAAAAAABAEBAQEAAAAAAAAAAAAAAAAAAAQFEAEAAAAAAAAAAAAAAAAAAAAAEQEAAAAAAAAAAAAAAAAAAAAA/8AAEQgAIAAgAwEiAAIRAAMRAP/aAAwDAQACEQMRAD8AjAQNEAAAAAB//9k=";

async function camera(token: string, age: string) {
  await sql(`insert into cameras (token, created_at) values ($1, now() - ${age})`, [token]);
}

async function profile(token: string) {
  await sql(
    `insert into profiles (id, shooter_token, username, emoji_1, emoji_2, emoji_3)
     values ($1, $2, 'Ada', '📷', '✨', '🌈')`,
    [randomUUID(), token],
  );
}

async function frame(
  token: string,
  caption: string,
  created: string,
  ready: string,
  developed: string | null = null,
) {
  const id = randomUUID();
  await sql(
    `insert into photos (id, shooter_token, caption, image_b64, created_at, ready_at, developed_at)
     values ($1, $2, $3, $4, now() - ${created}, now() - ${ready}, ${developed ? `now() - ${developed}` : "null"})`,
    [id, token, caption, JPEG],
  );
  return id;
}

test("a ready frame survives a close and another camera's shot, and a month-old latent does not", async () => {
  const token = randomUUID();
  const proof = await cameraProof(token);
  await camera(token, "interval '2 days'");
  await profile(token);
  const fresh = await frame(token, "Just ready", "interval '40 minutes'", "interval '10 minutes'");
  const weekend = await frame(token, "Left over the weekend", "interval '49 hours'", "interval '48 hours'");
  const month = await frame(token, "A month in the lab", "interval '31 days'", "interval '31 days'");
  const counting = await frame(token, "Still counting", "interval '10 minutes'", "interval '-20 minutes'");
  const bathed = await frame(token, "Already bathed", "interval '10 days'", "interval '10 days'", "interval '9 days'");

  const young = randomUUID();
  await camera(young, "interval '1 hour'");
  const unclaimed = await frame(young, "No profile yet", "interval '3 hours'", "interval '2 hours'");
  const named = randomUUID();
  await camera(named, "interval '1 hour'");
  await profile(named);
  const claimed = await frame(named, "Named and waiting", "interval '3 hours'", "interval '2 hours'");

  const other = randomUUID();
  const otherProof = await cameraProof(other);
  await camera(other, "interval '2 days'");
  await createPhoto({
    token: other,
    proof: otherProof,
    caption: "",
    imageBase64: JPEG,
    eventId: null,
    dev: false,
    dateStamp: false,
    capturedAt: Date.now(),
  });

  const lab = await listLab(token);
  assert.equal(lab.find((photo) => photo.id === fresh)?.labState, "ready");
  assert.equal(lab.find((photo) => photo.id === weekend)?.labState, "ready");
  assert.equal(lab.some((photo) => photo.id === month), false);
  assert.equal(lab.find((photo) => photo.id === counting)?.labState, "developing");
  assert.equal(lab.find((photo) => photo.id === bathed)?.labState, "developed");

  const youngLab = await listLab(young);
  assert.equal(youngLab.some((photo) => photo.id === unclaimed), false);
  const namedLab = await listLab(named);
  assert.equal(namedLab.find((photo) => photo.id === claimed)?.labState, "ready");

  const gone = await sql<{ id: string }>(`select id from photos where id = $1`, [month]);
  assert.equal(gone.length, 0);
  const still = await sql<{ id: string }>(`select id from photos where id = any($1::text[])`, [
    [fresh, weekend, counting, bathed, claimed],
  ]);
  assert.equal(still.length, 5);
});
