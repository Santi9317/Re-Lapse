import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { sql } from "@/lib/db";
import { HttpError } from "@/server/http";
import { cameraProof } from "@/server/quota";
import { closeOutEvent, getAlbum, getEvent, listAlbums, listEvents, listFeed } from "@/server/store";

const image = "a".repeat(120);

async function camera(token: string) {
  await sql(`insert into cameras (token, created_at) values ($1, now() - interval '2 days')`, [token]);
}

async function readyEvent(id: string, owner: string, name: string, inviteOnly: boolean) {
  await sql(
    `insert into events (id, name, duration_hours, starts_at, ends_at, reveal_at, owner_token, invite_only)
     values ($1, $2, 1, now() - interval '26 hours', now() - interval '25 hours', now() - interval '1 hour', $3, $4)`,
    [id, name, owner, inviteOnly],
  );
  await sql(
    `insert into event_members (event_id, shooter_token) values ($1, $2) on conflict do nothing`,
    [id, owner],
  );
}

test("closing out a used timecapsule makes a gallery, posts the kept frames, and retires it", async () => {
  const ada = randomUUID();
  const bea = randomUUID();
  const eventId = randomUUID();
  const kept = randomUUID();
  const guestKept = randomUUID();
  const held = randomUUID();
  const sticker = randomUUID();
  const proof = await cameraProof(ada);
  await camera(ada);
  await camera(bea);
  await readyEvent(eventId, ada, "Sunday market", true);
  await sql(
    `insert into event_members (event_id, shooter_token) values ($1, $2) on conflict do nothing`,
    [eventId, bea],
  );
  await sql(
    `insert into photos (id, shooter_token, caption, image_b64, event_id, created_at, ready_at, published_at)
     values
       ($1, $2, 'Mine', $3, $4, now() - interval '26 hours', now() - interval '25 hours', now() - interval '2 hours'),
       ($5, $6, 'Bea', $3, $4, now() - interval '26 hours', now() - interval '25 hours', now() - interval '90 minutes')`,
    [kept, ada, image, eventId, guestKept, bea],
  );
  await sql(
    `insert into photos (id, shooter_token, caption, image_b64, event_id, created_at, ready_at)
     values ($1, $2, 'Held', $3, $4, now() - interval '26 hours', now() - interval '25 hours')`,
    [held, ada, image, eventId],
  );
  await sql(
    `insert into stickers (id, photo_id, shooter_token, emoji) values ($1, $2, $3, '✨')`,
    [sticker, kept, ada],
  );

  await assert.rejects(closeOutEvent(eventId, bea, await cameraProof(bea), [kept]), (error: unknown) => {
    assert.ok(error instanceof HttpError);
    assert.equal(error.status, 403);
    assert.equal(error.message, "Only the person who started the timecapsule can close it out.");
    return true;
  });

  const album = await closeOutEvent(eventId, ada, proof, [kept, guestKept]);
  assert.equal(album.name, "Sunday market");
  assert.equal(album.owner, true);
  assert.equal(album.frameCount, 1);
  assert.equal(album.coverPhotoId, kept);

  const opened = await getAlbum(album.id, ada);
  assert.deepEqual(
    opened?.photos.map((photo) => photo.id),
    [kept],
  );
  assert.equal(opened?.photos[0]?.eventId, null);
  assert.equal(opened?.photos[0]?.onFeed, true);
  assert.equal((await listAlbums(bea)).some((item) => item.id === album.id), false);

  const keptRow = await sql<{ event_id: string | null; album_id: string | null; published_age: number; developed: boolean }>(
    `select
       event_id,
       album_id,
       extract(epoch from (now() - published_at)) as published_age,
       developed_at is not null as developed
     from photos
     where id = $1`,
    [kept],
  );
  assert.equal(keptRow[0]?.event_id, null);
  assert.equal(keptRow[0]?.album_id, album.id);
  assert.equal(keptRow[0]?.developed, true);
  assert.ok(Number(keptRow[0]?.published_age) > 60 * 60);

  const guestRow = await sql<{ event_id: string | null; album_id: string | null; published_at: string | null }>(
    `select event_id, album_id, published_at from photos where id = $1`,
    [guestKept],
  );
  assert.equal(guestRow[0]?.event_id, null);
  assert.equal(guestRow[0]?.album_id, null);
  assert.ok(guestRow[0]?.published_at);

  const heldRow = await sql<{ id: string }>(`select id from photos where id = $1`, [held]);
  assert.equal(heldRow.length, 0);
  const stuck = await sql<{ id: string }>(`select id from stickers where id = $1`, [sticker]);
  assert.equal(stuck[0]?.id, sticker);

  const feed = await listFeed(ada);
  assert.equal(feed.some((item) => item.id === kept), true);
  assert.equal(feed.some((item) => item.id === guestKept), true);
  assert.equal(feed.some((item) => item.id === held), false);
  assert.equal(await getEvent(eventId, ada), null);
  assert.equal((await listEvents(ada)).some((item) => item.id === eventId), false);
  assert.equal((await listEvents(bea)).some((item) => item.id === eventId), false);

  await assert.rejects(closeOutEvent(eventId, ada, proof, []), (error: unknown) => {
    assert.ok(error instanceof HttpError);
    assert.equal(error.status, 404);
    return true;
  });
});

test("an unpicked timecapsule sends every frame, and an open roll ignores a short list", async () => {
  const ada = randomUUID();
  const proof = await cameraProof(ada);
  await camera(ada);

  const fresh = randomUUID();
  const shot = randomUUID();
  const other = randomUUID();
  await readyEvent(fresh, ada, "Unpicked", true);
  await sql(
    `insert into photos (id, shooter_token, caption, image_b64, event_id, created_at, ready_at)
     values
       ($1, $2, 'One', $3, $4, now() - interval '26 hours', now() - interval '25 hours'),
       ($5, $2, 'Two', $3, $4, now() - interval '26 hours', now() - interval '25 hours')`,
    [shot, ada, image, fresh, other],
  );
  const made = await closeOutEvent(fresh, ada, proof, [shot, other]);
  const gallery = await getAlbum(made.id, ada);
  assert.equal(gallery?.album.frameCount, 2);
  assert.equal(gallery?.photos.every((photo) => photo.onFeed && photo.eventId == null), true);

  const open = randomUUID();
  const shared = randomUUID();
  const stranger = randomUUID();
  await readyEvent(open, ada, "Open roll", false);
  await sql(
    `insert into photos (id, shooter_token, caption, image_b64, event_id, created_at, ready_at, developed_at)
     values ($1, $2, 'Shared', $3, $4, now() - interval '4 hours', now() - interval '3 hours', now() - interval '3 hours')`,
    [shared, ada, image, open],
  );
  const rolled = await closeOutEvent(open, ada, proof, [stranger]);
  const still = await sql<{ id: string; event_id: string | null; published_at: string | null }>(
    `select id, event_id, published_at from photos where id = $1`,
    [shared],
  );
  assert.equal(still[0]?.event_id, null);
  assert.ok(still[0]?.published_at);
  assert.equal((await getAlbum(rolled.id, ada))?.photos.some((photo) => photo.id === shared), true);
  assert.equal(await getEvent(open, ada), null);
});

test("a clear close-out drops the frames, and a timecapsule that is not back stays", async () => {
  const ada = randomUUID();
  const proof = await cameraProof(ada);
  await camera(ada);
  const eventId = randomUUID();
  const shot = randomUUID();
  await readyEvent(eventId, ada, "Clear", true);
  await sql(
    `insert into photos (id, shooter_token, caption, image_b64, event_id, created_at, ready_at, published_at)
     values ($1, $2, 'Up', $3, $4, now() - interval '26 hours', now() - interval '25 hours', now())`,
    [shot, ada, image, eventId],
  );
  const album = await closeOutEvent(eventId, ada, proof, []);
  assert.equal(album.frameCount, 0);
  assert.equal(album.name, "Clear");
  const gone = await sql<{ id: string }>(`select id from photos where id = $1`, [shot]);
  assert.equal(gone.length, 0);
  assert.equal(await getEvent(eventId, ada), null);

  const sealing = randomUUID();
  await sql(
    `insert into events (id, name, duration_hours, starts_at, ends_at, reveal_at, owner_token, invite_only)
     values ($1, 'Sealing', 1, now() - interval '2 hours', now() - interval '1 hour', now() + interval '23 hours', $2, true)`,
    [sealing, ada],
  );
  await assert.rejects(closeOutEvent(sealing, ada, proof, []), (error: unknown) => {
    assert.ok(error instanceof HttpError);
    assert.equal(error.status, 409);
    assert.equal(error.message, "The timecapsule isn't back yet.");
    return true;
  });
  assert.ok(await getEvent(sealing, ada));

  await assert.rejects(closeOutEvent(randomUUID(), ada, proof, []), (error: unknown) => {
    assert.ok(error instanceof HttpError);
    assert.equal(error.status, 404);
    assert.equal(error.message, "That timecapsule is gone.");
    return true;
  });
  await assert.rejects(closeOutEvent(sealing, ada, proof, [randomUUID()]), (error: unknown) => {
    assert.ok(error instanceof HttpError);
    assert.equal(error.status, 409);
    return true;
  });
});
