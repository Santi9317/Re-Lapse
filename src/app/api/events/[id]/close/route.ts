import { asRecord, json, readJson, toErrorResponse } from "@/server/http";
import { requireMember } from "@/server/gate";
import { closeOutEvent } from "@/server/store";
import { cleanPhotoIds, readProof, requireUuid } from "@/server/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const body = asRecord(await readJson(request));
    const token = await requireMember(request);
    const album = await closeOutEvent(
      requireUuid(id, "That timecapsule is gone."),
      token,
      readProof(request),
      cleanPhotoIds(body.photoIds),
    );
    return json(album, 201);
  } catch (error) {
    return toErrorResponse(error);
  }
}
