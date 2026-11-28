export type CloseOutPhoto = { id: string; onFeed: boolean };

/** The starter can close out a timecapsule once it has come back. */
export function canCloseOut(event: { owner: boolean; status: string }): boolean {
  return event.owner && event.status === "ready";
}

/**
 * Frames close-out keeps.
 * An open roll already put every frame on the feed, so all of them stay.
 * An invite roll uses the checks when they were changed, the saved feed when
 * they were not, and every frame when nothing has been sent yet.
 */
export function closeOutSelection(input: {
  inviteOnly: boolean;
  photos: readonly CloseOutPhoto[];
  picked: readonly string[];
  dirty: boolean;
}): string[] {
  const photos = input.photos;
  if (!input.inviteOnly) return photos.map((photo) => photo.id);
  if (input.dirty) {
    const chosen = new Set(input.picked);
    return photos.filter((photo) => chosen.has(photo.id)).map((photo) => photo.id);
  }
  const onFeed = photos.filter((photo) => photo.onFeed).map((photo) => photo.id);
  if (onFeed.length > 0) return onFeed;
  return photos.map((photo) => photo.id);
}

/** What close-out will do, in the same words as the confirm. */
export function closeOutBlurb(frames: number, kept: number): string {
  if (frames === 0) {
    return "Nobody shot this one. An empty gallery keeps the name, and this timecapsule comes off the list.";
  }
  if (kept <= 0) {
    return "Nothing goes on the feed. The frames are dropped, an empty gallery keeps the name, and this timecapsule comes off the list.";
  }
  if (kept < frames) {
    return "The frames you picked go on the feed. The ones you shot go into a gallery. Frames left out are dropped. This timecapsule comes off the list.";
  }
  return "Its frames go on the feed, and the ones you shot go in a gallery with this name. Then this timecapsule comes off the list.";
}
