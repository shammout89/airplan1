// P0-2 — Aircraft configuration tree (read model).
// Builds one installation tree per aircraft from approved components, assemblies and
// approved movement records. Nothing is stored here: install/remove/transfer stay in the
// existing movement workflow, so lifecycle, permissions and audit remain unchanged.
import {componentAircraftId, resolvedComponentLife} from './component-tree';
import {componentBtbStatus} from './component-status';

type Ctx = {records: any[]; items: any[]};

export const CONFIGURATION_COLUMNS = [
  'aircraft', 'aircraftId', 'msn', 'hierarchy', 'level', 'position', 'ata', 'componentId', 'component',
  'partNumber', 'serialNumber', 'category', 'condition', 'installationStatus', 'installDate', 'removalDate',
  'tsnHours', 'tsnCycles', 'limitHours', 'limitCycles', 'expiryDate', 'btbStatus', 'lifeStatus',
] as const;

function makeNode(comp: any, components: any[], records: any[], movements: any[]) {
  const d = comp.data || {};
  let life: any = null, lifeError = '';
  try { life = resolvedComponentLife(comp, components, records); }
  catch (error) { lifeError = error instanceof Error ? error.message : ''; }
  const installed = !!(d.installation || d.assembly);
  const lastRemove = installed ? null : [...movements].reverse().find((m) => m.data?.action === 'remove');
  const lastInstall = [...movements].reverse().find((m) => ['install', 'transfer'].includes(m.data?.action));
  const installDate = installed
    ? String(d.installation?.date || (d.assembly?.at ? String(d.assembly.at).slice(0, 10) : '') || '')
    : String(lastInstall?.data?.date || '');
  const removalDate = installed
    ? ''
    : String(lastRemove?.data?.date || (lastRemove?.updated ? String(lastRemove.updated).slice(0, 10) : '') || '');
  return {
    componentId: comp.id,
    name: String(d.name || ''),
    partNumber: String(d.partNumber || ''),
    serialNumber: String(d.serialNumber || ''),
    category: String(d.category || ''),
    condition: String(d.condition || ''),
    ata: String(d.ata || ''),
    unitType: String(d.unitType || 'component'),
    position: installed ? String(d.installation?.position || d.assembly?.position || '') : '',
    installationStatus: installed ? 'installed' : 'removed',
    installDate,
    removalDate,
    lastAircraftId: String(d.installation?.aircraftId || lastRemove?.data?.aircraftId || ''),
    lastRemovalReason: String(lastRemove?.data?.removalReason || ''),
    life: life ? {
      hours: life.hours, cycles: life.cycles, leftHours: life.leftHours, leftCycles: life.leftCycles,
      leftDays: life.leftDays, status: life.status,
    } : null,
    lifeError,
    limitHours: d.limitHours ?? null,
    limitCycles: d.limitCycles ?? null,
    expiryDate: String(d.expiryDate || ''),
    btbStatus: componentBtbStatus({data: d} as never).id,
    children: [] as any[],
  };
}

export function buildAircraftConfiguration(ctx: Ctx, options: {allowed?: Set<string> | null; aircraftId?: string | null; generatedAt?: string} = {}) {
  const allowed = options.allowed || null;
  const onlyAircraft = options.aircraftId || null;
  const components = (ctx.items || []).filter((i: any) => i.kind === 'component' && i.state === 'approved');
  const planes = (ctx.records || []).filter((r: any) => r.kind === 'aircraft' && (!allowed || allowed.has(r.id)) && (!onlyAircraft || r.id === onlyAircraft));
  const movements = (ctx.items || []).filter((i: any) => i.kind === 'movement' && i.state === 'approved');
  const planeName = new Map<string, string>(planes.map((p: any) => [p.id, String(p.data?.name || p.id)]));
  const allPlaneName = new Map<string, string>((ctx.records || []).filter((r: any) => r.kind === 'aircraft').map((p: any) => [p.id, String(p.data?.name || p.id)]));

  const entries = new Map<string, {node: any; aircraftId: string | null; parentId: string}>();
  for (const comp of components) {
    let aircraftId: string | null = null;
    try { aircraftId = componentAircraftId(comp, components); }
    catch { aircraftId = null; }
    const list = movements.filter((m: any) => m.data?.componentId === comp.id).sort((a: any, b: any) => {
      const ad = String(a.data?.date || a.updated || ''), bd = String(b.data?.date || b.updated || '');
      return ad === bd ? String(a.updated || '').localeCompare(String(b.updated || '')) : ad.localeCompare(bd);
    });
    entries.set(comp.id, {
      node: makeNode(comp, components, ctx.records, list),
      aircraftId,
      parentId: String(comp.data?.assembly?.parentId || ''),
    });
  }

  const aircraft = planes.map((plane: any) => {
    const members = [...entries.values()].filter((e) => e.aircraftId === plane.id);
    const byId = new Map<string, any>(members.map((e) => [e.node.componentId, e.node]));
    const parents = new Map<string, string>(members.map((e) => [e.node.componentId, e.parentId]));
    const hasCycle = (childId: string, parentId: string) => {
      let cur = parentId;
      const seen = new Set<string>();
      while (cur) {
        if (cur === childId || seen.has(cur)) return true;
        seen.add(cur);
        cur = parents.get(cur) || '';
      }
      return false;
    };
    const roots: any[] = [];
    for (const e of members) {
      const parent = byId.get(e.parentId);
      if (parent && e.parentId !== e.node.componentId && !hasCycle(e.node.componentId, e.parentId)) parent.children.push(e.node);
      else roots.push(e.node);
    }
    const sortTree = (nodes: any[]): any[] => nodes.sort((a, b) => a.name.localeCompare(b.name) || a.componentId.localeCompare(b.componentId)).map((n) => ({...n, children: sortTree(n.children)}));
    const tree = sortTree(roots);
    const flat = (nodes: any[]): any[] => nodes.flatMap((n) => [n, ...flat(n.children)]);
    const all = flat(tree);
    return {
      aircraftId: plane.id,
      registration: String(plane.data?.name || ''),
      name: String(plane.data?.name || ''),
      manufacturer: String(plane.data?.manufacturer || ''),
      model: String(plane.data?.model || ''),
      msn: String(plane.data?.msn || ''),
      hours: plane.data?.hours ?? null,
      cycles: plane.data?.cycles ?? null,
      tree,
      componentCount: all.length,
      llpCount: all.filter((n) => n.category === 'LLP').length,
    };
  });

  const uninstalled = [...entries.values()]
    .filter((e) => !e.aircraftId && e.node.installationStatus === 'removed')
    .filter((e) => {
      if (onlyAircraft) return e.node.lastAircraftId === onlyAircraft;
      return !allowed || !e.node.lastAircraftId || allowed.has(e.node.lastAircraftId);
    })
    .sort((a, b) => a.node.name.localeCompare(b.node.name) || a.node.componentId.localeCompare(b.node.componentId))
    .map((e) => ({...e.node, lastAircraft: allPlaneName.get(e.node.lastAircraftId) || ''}));

  const installedNodes = aircraft.flatMap((p) => {
    const flat = (nodes: any[]): any[] => nodes.flatMap((n) => [n, ...flat(n.children)]);
    return flat(p.tree);
  });
  const allNodes = [...installedNodes, ...uninstalled];
  return {
    generatedAt: options.generatedAt || new Date().toISOString(),
    aircraft,
    uninstalled,
    summary: {
      aircraft: aircraft.length,
      installed: installedNodes.length,
      uninstalled: uninstalled.length,
      llp: allNodes.filter((n) => n.category === 'LLP').length,
      btbGap: allNodes.filter((n) => n.btbStatus === 'gap').length,
    },
  };
}

export function configurationRows(result: ReturnType<typeof buildAircraftConfiguration>) {
  const rows: Record<string, unknown>[] = [];
  const push = (node: any, plane: any, hierarchy: string, level: number) => {
    rows.push({
      aircraft: plane?.registration || '', aircraftId: plane?.aircraftId || '', msn: plane?.msn || '',
      hierarchy, level, position: node.position, ata: node.ata, componentId: node.componentId, component: node.name,
      partNumber: node.partNumber, serialNumber: node.serialNumber, category: node.category, condition: node.condition,
      installationStatus: node.installationStatus, installDate: node.installDate, removalDate: node.removalDate,
      tsnHours: node.life?.hours ?? '', tsnCycles: node.life?.cycles ?? '', limitHours: node.limitHours ?? '',
      limitCycles: node.limitCycles ?? '', expiryDate: node.expiryDate, btbStatus: node.btbStatus, lifeStatus: node.life?.status ?? '',
    });
    for (const child of node.children || []) push(child, plane, hierarchy + ' > ' + child.name, level + 1);
  };
  for (const plane of result.aircraft) for (const node of plane.tree) push(node, plane, node.name, 0);
  for (const node of result.uninstalled) {
    rows.push({
      aircraft: node.lastAircraft || '', aircraftId: node.lastAircraftId || '', msn: '', hierarchy: node.name, level: 0,
      position: '', ata: node.ata, componentId: node.componentId, component: node.name, partNumber: node.partNumber,
      serialNumber: node.serialNumber, category: node.category, condition: node.condition, installationStatus: 'removed',
      installDate: node.installDate, removalDate: node.removalDate, tsnHours: node.life?.hours ?? '',
      tsnCycles: node.life?.cycles ?? '', limitHours: node.limitHours ?? '', limitCycles: node.limitCycles ?? '',
      expiryDate: node.expiryDate, btbStatus: node.btbStatus, lifeStatus: node.life?.status ?? '',
    });
  }
  return rows;
}

function csvCell(value: unknown) {
  const text = value == null ? '' : String(value);
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

export function configurationCsv(result: ReturnType<typeof buildAircraftConfiguration>) {
  const lines = [CONFIGURATION_COLUMNS.join(',')];
  for (const row of configurationRows(result)) lines.push(CONFIGURATION_COLUMNS.map((key) => csvCell(row[key])).join(','));
  return '\ufeff' + lines.join('\n') + '\n';
}
