// LiveKit access tokens for viewers: HS256 JWTs signed with the project's API
// secret (https://docs.livekit.io/frontends/reference/tokens-grants/).
// Viewers can watch and listen; they can't publish anything into the room.

import { createHmac, randomUUID } from "node:crypto";

const b64url = (data) => Buffer.from(data).toString("base64url");

/** A token for a new viewer of `room`, valid for `ttl` seconds. */
export function viewerToken({ apiKey, apiSecret, ttl = 6 * 3600 }, room, now = Math.floor(Date.now() / 1000)) {
  const header = { alg: "HS256", typ: "JWT" };
  const claims = {
    iss: apiKey,
    sub: `beyt-${randomUUID().slice(0, 8)}`,
    nbf: now - 10,
    exp: now + ttl,
    // Left out, LiveKit grants publishing; a viewer only subscribes.
    video: { room, roomJoin: true, canSubscribe: true, canPublish: false, canPublishData: false },
  };
  const body = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  return `${body}.${createHmac("sha256", apiSecret).update(body).digest("base64url")}`;
}

/** Room names are free text up to 256 bytes, without control characters. */
export const validRoom = (room) =>
  typeof room === "string" && room.trim() !== "" && Buffer.byteLength(room) <= 256 && !/[\u0000-\u001f\u007f]/.test(room);
