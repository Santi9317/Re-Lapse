import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PUT as savePinRoute } from "@/app/api/profile/pin/route";
import { sql } from "@/lib/db";
import { cameraProof } from "@/server/quota";
import { PIN_SAVE_RETRY } from "@/server/profile-pin";

async function acceptedCamera(name: string): Promise<{ token: string; proof: string }> {
  const token = randomUUID();
  const proof = await cameraProof(token);
  await sql(`insert into cameras (token, created_at) values ($1, now())`, [token]);
  await sql(
    `insert into join_requests (id, camera_token, display_name, status) values ($1, $2, $3, 'accepted')`,
    [randomUUID(), token, name],
  );
  await sql(
    `insert into profiles (id, shooter_token, username, emoji_1, emoji_2, emoji_3) values ($1, $2, $3, '📷', '✨', '🌈')`,
    [randomUUID(), token, name],
  );
  return { token, proof };
}

function savePin(token: string, proof: string, pin: string): Request {
  return new Request("http://127.0.0.1/api/profile/pin", {
    method: "PUT",
    headers: {
      "content-type": "application/json",
      cookie: `relapse_auth=${token}.${proof}`,
    },
    body: JSON.stringify({ pin }),
  });
}

async function pinHash(token: string): Promise<string | null> {
  const rows = await sql<{ pin_hash: string | null }>(
    `select c.pin_hash as pin_hash from cameras c where c.token = $1`,
    [token],
  );
  const hash = rows[0]?.pin_hash ? String(rows[0].pin_hash) : "";
  return hash.length > 0 ? hash : null;
}

test("a recovery PIN that is already stored asks for six different digits", async () => {
  await sql(`create unique index cameras_pin_hash_idx on cameras (pin_hash) where pin_hash is not null`);
  await sql(`create unique index profiles_pin_hash_idx on profiles (pin_hash) where pin_hash is not null`);
  try {
    const ada = await acceptedCamera("Ada");
    const bea = await acceptedCamera("Bea");
    const first = await savePinRoute(savePin(ada.token, ada.proof, "048213"));
    assert.equal(first.status, 200);
    const adaHash = await pinHash(ada.token);
    assert.equal(typeof adaHash, "string");

    const taken = await savePinRoute(savePin(bea.token, bea.proof, "048213"));
    const body = (await taken.json()) as { error?: string; set?: unknown };
    assert.equal(taken.status, 409);
    assert.deepEqual(body, { error: PIN_SAVE_RETRY });
    assert.equal(body.error, "Pick another six digits and try again.");
    const text = JSON.stringify(body);
    assert.equal(text.includes("Ada"), false);
    assert.equal(text.includes("Bea"), false);
    assert.equal(text.includes("taken"), false);
    assert.equal(text.includes("belong"), false);
    assert.equal(text.includes("pin_hash"), false);
    assert.equal(text.includes(adaHash ?? "missing-hash"), false);
    assert.equal(await pinHash(bea.token), null);
    const beaProfile = await sql<{ pin_hash: string | null }>(
      `select pin_hash from profiles where shooter_token = $1`,
      [bea.token],
    );
    assert.equal(beaProfile[0]?.pin_hash ?? null, null);
    assert.equal(await pinHash(ada.token), adaHash);

    const again = await savePinRoute(savePin(ada.token, ada.proof, "048213"));
    assert.equal(again.status, 200);
    assert.equal(await pinHash(ada.token), adaHash);

    const other = await savePinRoute(savePin(bea.token, bea.proof, "159307"));
    assert.equal(other.status, 200);
    assert.equal(typeof (await pinHash(bea.token)), "string");
    assert.notEqual(await pinHash(bea.token), adaHash);
  } finally {
    await sql(`drop index if exists cameras_pin_hash_idx`);
    await sql(`drop index if exists profiles_pin_hash_idx`);
  }
});

test("a profile hash that is already stored rolls the camera write back", async () => {
  await sql(`create unique index profiles_pin_hash_idx on profiles (pin_hash) where pin_hash is not null`);
  try {
    const ada = await acceptedCamera("Ada");
    const bea = await acceptedCamera("Bea");
    const first = await savePinRoute(savePin(ada.token, ada.proof, "370415"));
    assert.equal(first.status, 200);
    const before = await pinHash(bea.token);
    const taken = await savePinRoute(savePin(bea.token, bea.proof, "370415"));
    const body = (await taken.json()) as { error?: string };
    assert.equal(taken.status, 409);
    assert.equal(body.error, PIN_SAVE_RETRY);
    assert.equal(await pinHash(bea.token), before);
    const profile = await sql<{ pin_hash: string | null }>(
      `select pin_hash from profiles where shooter_token = $1`,
      [bea.token],
    );
    assert.equal(profile[0]?.pin_hash ?? null, null);
  } finally {
    await sql(`drop index if exists profiles_pin_hash_idx`);
  }
});

test("the same six digits can belong to another name, and the save does not say so", async () => {
  const ada = await acceptedCamera("Ada");
  const cy = await acceptedCamera("Cy");
  const first = await savePinRoute(savePin(ada.token, ada.proof, "246801"));
  const second = await savePinRoute(savePin(cy.token, cy.proof, "246801"));
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.deepEqual(await second.json(), { set: true });
  const adaHash = await pinHash(ada.token);
  assert.equal(await pinHash(cy.token), adaHash);
  const names = await sql<{ username: string }>(
    `select username from profiles where pin_hash = $1 order by username`,
    [adaHash],
  );
  assert.deepEqual(
    names.map((row) => row.username),
    ["Ada", "Cy"],
  );
});
