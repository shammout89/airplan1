import { z } from "zod";
import { AccessError } from "./permissions";

/**
 * Shared validation for write endpoints.
 *
 * The rules are deliberately structural, not a rewrite of each route's business
 * contract: envelopes, primitive types, enums and size ceilings are enforced here
 * so a malformed body fails with a precise 400 before any authorization work or
 * database write, while unknown fields still pass through to the existing domain
 * normalizers (`normalizeAircraft`, `taskLimits`, `normalizeField`, ...). That
 * keeps every previously accepted payload accepted.
 */

export const MAX_JSON_BODY_BYTES = 1_048_576;

export class PayloadError extends AccessError {
  constructor(message: string, readonly fields: string[] = []) {
    super(message, 400);
  }
}

function describe(error: z.ZodError) {
  return error.issues.slice(0, 5).map((issue) => {
    const path = issue.path.length ? issue.path.join(".") : "(root)";
    return `${path}: ${issue.message}`;
  });
}

/** Parses a JSON request body against a schema, rejecting oversized bodies first. */
export async function readJson<T>(request: Request, schema: z.ZodType<T>, maxBytes = MAX_JSON_BODY_BYTES): Promise<T> {
  const declared = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new AccessError("الطلب أكبر من الحد المسموح", 413);
  }
  let text: string;
  try {
    text = await request.text();
  } catch {
    throw new PayloadError("تعذر قراءة الطلب");
  }
  if (new TextEncoder().encode(text).length > maxBytes) {
    throw new AccessError("الطلب أكبر من الحد المسموح", 413);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new PayloadError("JSON غير صالح");
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    const fields = describe(result.error);
    throw new PayloadError(`حمولة غير صالحة — ${fields.join("؛ ")}`, fields);
  }
  return result.data;
}

const identifier = z.string().trim().min(1).max(200);
const dataObject = z.record(z.string(), z.unknown());

/** POST /api/data — aircraft, maintenance task or custom field record. */
export const recordWriteSchema = z
  .object({
    kind: z.enum(["aircraft", "task", "field"]),
    id: identifier.optional(),
    action: identifier.optional(),
    data: dataObject,
  })
  .loose()
  .refine((body) => JSON.stringify(body.data).length <= 20000, {
    path: ["data"],
    message: "بيانات السجل أكبر من الحد المسموح",
  });

export type RecordWrite = z.infer<typeof recordWriteSchema>;

/** POST /api/team — membership administration and local account lifecycle. */
export const teamWriteSchema = z
  .object({
    action: z.enum(["create", "invite", "update", "reset"]).optional(),
    id: identifier.optional(),
    accountId: identifier.optional(),
    email: z.string().trim().max(254).optional(),
    name: z.string().trim().max(200).optional(),
    role: z.string().trim().max(40).optional(),
    state: z.enum(["active", "disabled"]).optional(),
    password: z.string().max(200).optional(),
    confirm: z.string().max(200).optional(),
  })
  .loose();

export type TeamWrite = z.infer<typeof teamWriteSchema>;

/** POST /api/aircraft-references — catalogue values used by the aircraft form. */
export const referenceWriteSchema = z
  .object({
    id: identifier.optional(),
    kind: z.string().trim().max(80).optional(),
    values: z.array(z.string().max(200)).max(500).optional(),
    value: z.string().max(200).optional(),
    active: z.boolean().optional(),
    data: dataObject.optional(),
  })
  .loose();

/**
 * POST /api/workflow — task approval transitions.
 * `id` and `expectedRevision` are optional here on purpose: the route answers a
 * missing record with 404 and a missing or stale revision with 409, and clients
 * show a different recovery prompt for each. The schema only rejects a malformed
 * type, never the route's documented status for an absent field.
 */
export const workflowWriteSchema = z
  .object({
    id: identifier.optional(),
    action: z.enum(["submit", "review", "approve", "return", "close"]),
    expectedRevision: identifier.optional(),
    expectedAircraftRevision: identifier.optional(),
    reason: z.string().max(2000).optional(),
  })
  .loose()
  .refine((body) => JSON.stringify(body).length <= 12000, {
    path: ["body"],
    message: "طلب الاعتماد أكبر من الحد المسموح",
  });

/** POST /api/settings — versioned settings and field previews. */
export const settingsWriteSchema = z
  .object({
    kind: identifier,
    code: identifier.nullable().optional(),
    data: z.unknown().optional(),
    preview: z.boolean().optional(),
    previousId: identifier.nullable().optional(),
    id: identifier.optional(),
  })
  .loose()
  .refine((body) => JSON.stringify(body).length <= 40000, {
    path: ["body"],
    message: "إعداد أكبر من الحد المسموح",
  });

/** POST /api/notifications — incident acknowledgement. */
export const notificationWriteSchema = z
  .object({
    action: z.enum(["acknowledge"]),
    id: identifier.optional(),
    reason: z.string().max(2000).optional(),
  })
  .loose();

/** POST /api/company — company profile revision. */
export const companyWriteSchema = z
  .object({
    data: dataObject,
    expectedVersion: z.union([identifier, z.null()]),
  })
  .loose();

/** Error body used by `failure()`; kept here so payload rejections stay uniform. */
export function payloadFailure(error: PayloadError) {
  return Response.json({ error: error.message, fields: error.fields }, { status: error.status });
}
