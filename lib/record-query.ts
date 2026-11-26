import {
  AircraftScopePolicy,
  AircraftScopeRecord,
  DEFAULT_AIRCRAFT_SCOPE,
  extractScopedAircraftIds,
} from "./aircraft-scope";

/**
 * SQL-level paginated record read model (`GET /api/data?view=records`).
 *
 * The default `/api/data` response keeps loading the complete set because every
 * existing client depends on it. This opt-in view filters, counts and pages inside
 * SQLite, including the aircraft scope restriction, so a restricted member never
 * transfers rows outside their scope and page numbers match the filtered total.
 */

const KINDS = ["aircraft", "task", "field"] as const;
const MAX_LIMIT = 200;
const DEFAULT_LIMIT = 50;

type Row = Record<string, unknown>;
type SqlStatement = {
  bind(...values: unknown[]): SqlStatement;
  all(): Promise<{ results: Row[] }>;
  first(): Promise<Row | null | undefined>;
};
/** The subset of the D1/SQLite handle this read model uses. */
export type SqlDatabase = { prepare(query: string): SqlStatement };

export type PagedRecord = { id: string; kind: string; data: unknown; updated?: string | null };

function boundedNumber(raw: string | null, fallback: number, min: number, max: number) {
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

function textValue(value: unknown) {
  return typeof value === "string" ? value : undefined;
}

export async function pagedRecords(
  db: SqlDatabase,
  scope: string,
  url: URL,
  aircraftScope: AircraftScopePolicy = DEFAULT_AIRCRAFT_SCOPE,
) {
  const requestedKind = url.searchParams.get("kind") || "all";
  const kind = (KINDS as readonly string[]).includes(requestedKind) ? requestedKind : "all";
  const page = boundedNumber(url.searchParams.get("page"), 1, 1, 100000);
  const limit = boundedNumber(url.searchParams.get("limit"), DEFAULT_LIMIT, 1, MAX_LIMIT);
  const q = String(url.searchParams.get("q") || "").slice(0, 200).trim();
  const status = String(url.searchParams.get("status") || "").slice(0, 40).trim();

  const where: string[] = ["owner=?"];
  const args: unknown[] = [scope];
  if (kind !== "all") {
    where.push("kind=?");
    args.push(kind);
  } else {
    where.push("kind IN ('aircraft','task','field')");
  }
  if (q) {
    where.push(
      "(json_extract(data,'$.name') LIKE ? OR json_extract(data,'$.label') LIKE ? OR json_extract(data,'$.reference') LIKE ?)",
    );
    const pattern = `%${q}%`;
    args.push(pattern, pattern, pattern);
  }
  if (status) {
    where.push("json_extract(data,'$.status')=?");
    args.push(status);
  }

  if (aircraftScope?.mode === "restricted") {
    const planeRows = (await db.prepare("SELECT id,data FROM records WHERE owner=? AND kind='aircraft'").bind(scope).all())
      .results;
    const planes: AircraftScopeRecord[] = planeRows.map((row) => {
      const data = JSON.parse(String(row.data)) as Record<string, unknown>;
      return { id: String(row.id), model: textValue(data.model), type: textValue(data.type), name: textValue(data.name) };
    });
    const scoped = [...extractScopedAircraftIds(aircraftScope, planes)];
    if (!scoped.length) {
      return {
        records: [] as PagedRecord[],
        paging: { page, limit, total: 0, pages: 0, hasMore: false, kind, q, status, scope: "restricted" as const },
      };
    }
    const marks = scoped.map(() => "?").join(",");
    where.push(
      `((kind='aircraft' AND id IN (${marks})) OR (kind='task' AND json_extract(data,'$.aircraftId') IN (${marks})) OR kind='field')`,
    );
    args.push(...scoped, ...scoped);
  }

  const clause = where.join(" AND ");
  const counted = await db.prepare(`SELECT COUNT(*) AS total FROM records WHERE ${clause}`).bind(...args).first();
  const total = Number(counted?.total ?? 0);
  const rows = (
    await db
      .prepare(`SELECT * FROM records WHERE ${clause} ORDER BY kind,id LIMIT ? OFFSET ?`)
      .bind(...args, limit, (page - 1) * limit)
      .all()
  ).results;

  const pages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    records: rows.map((row) => ({ ...row, data: JSON.parse(String(row.data)) })) as PagedRecord[],
    paging: {
      page,
      limit,
      total,
      pages,
      hasMore: page < pages,
      kind,
      q,
      status,
      scope: aircraftScope?.mode === "restricted" ? ("restricted" as const) : ("workspace" as const),
    },
  };
}
