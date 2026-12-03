import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { sql } from "@/lib/db";
import { cameraProof } from "@/server/quota";
import { createAlbum, filePhoto, getAlbum, listFeed, readImage, readPublicProfile } from "@/server/store";

const image = "a".repeat(120);

test("a frame kept in a gallery or on a profile stays after it leaves the feed", async () => {
  const ada = randomUUID();
  const adaId = randomUUID();
  const proof = await cameraProof(ada);
  const galleryShot = randomUUID();
  const carouselShot = randomUUID();
  const eventShot = randomUUID();
  const plain = randomUUID();
  const fresh = randomUUID();
  const eventId = randomUUID();
  await sql(`insert into cameras (token, created_at) values ($1, now() - interval '2 days')`, [ada]);
  await sql(
    `insert into profiles (id, shooter_token, username, emoji_1, emoji_2, emoji_3, carousel)
     values ($1, $2, 'Ada', '📷', '✨', '🌈', '[]')`,
    [adaId, ada],
  );
  const gallery = await createAlbum("Sunday", ada, proof);
  await sql(
    `insert into photos (id, shooter_token, caption, image_b64, created_at, ready_at, developed_at, published_at)
     values
       ($1, $2, 'Gallery', $3, now() - interval '9 days', now() - interval '9 days', now() - interval '9 days', now() - interval '8 days'),
       ($4, $2, 'Carousel', $3, now() - interval '9 days', now() - interval '9 days', now() - interval '9 days', now() - interval '8 days'),
       ($5, $2, 'Plain', $3, now() - interval '9 days', now() - interval '9 days', now() - interval '9 days', now() - interval '8 days'),
       ($6, $2, 'Fresh', $3, now() - interval '1 hour', now() - interval '1 hour', now() - interval '1 hour', now() - interval '1 hour')`,
    [galleryShot, ada, image, carouselShot, plain, fresh],
  );
  await sql(
    `insert into events (id, name, duration_hours, owner_token, invite_only, starts_at, ends_at, reveal_at)
     values ($1, 'Old roll', 8, $2, true, now() - interval '10 days', now() - interval '9 days', now() - interval '8 days')`,
    [eventId, ada],
  );
  await sql(
    `insert into photos (id, shooter_token, caption, image_b64, event_id, created_at, ready_at, developed_at, published_at)
     values ($1, $2, 'Event', $3, $4, now() - interval '10 days', now() - interval '10 days', now() - interval '10 days', now() - interval '8 days')`,
    [eventShot, ada, image, eventId],
  );
  await filePhoto(galleryShot, ada, gallery.id);
  await sql(`update profiles set carousel = $2 where id = $1`, [adaId, JSON.stringify([carouselShot, eventShot])]);

  await createAlbum("Monday", ada, proof);

  const still = await sql<{ id: string; event_id: string | null }>(
    `select id, event_id from photos where id = any($1::text[]) order by id`,
    [[galleryShot, carouselShot, eventShot, plain, fresh]],
  );
  const ids = new Set(still.map((row) => row.id));
  assert.equal(ids.has(galleryShot), true);
  assert.equal(ids.has(carouselShot), true);
  assert.equal(ids.has(eventShot), true);
  assert.equal(ids.has(fresh), true);
  assert.equal(ids.has(plain), false);
  assert.equal(still.find((row) => row.id === eventShot)?.event_id, null);
  const eventGone = await sql<{ id: string }>(`select id from events where id = $1`, [eventId]);
  assert.equal(eventGone.length, 0);

  const opened = await getAlbum(gallery.id, ada);
  assert.equal(opened?.album.frameCount, 1);
  assert.equal(opened?.album.coverPhotoId, galleryShot);
  assert.deepEqual(
    opened?.photos.map((photo) => photo.id),
    [galleryShot],
  );
  const profile = await readPublicProfile(adaId);
  assert.deepEqual(profile?.carouselIds, [carouselShot, eventShot]);

  const feed = await listFeed(ada);
  const feedIds = new Set(feed.map((photo) => photo.id));
  assert.equal(feedIds.has(fresh), true);
  assert.equal(feedIds.has(galleryShot), false);
  assert.equal(feedIds.has(carouselShot), false);
  assert.equal(feedIds.has(eventShot), false);

  const galleryBytes = await readImage(galleryShot, ada);
  const carouselBytes = await readImage(carouselShot, ada);
  const eventBytes = await readImage(eventShot, ada);
  assert.ok(galleryBytes && galleryBytes.bytes.length > 0);
  assert.equal(galleryBytes?.visibility, "public");
  assert.ok(carouselBytes && carouselBytes.bytes.length > 0);
  assert.ok(eventBytes && eventBytes.bytes.length > 0);
  assert.equal(await readImage(plain, ada), null);
});
