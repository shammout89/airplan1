// Single documented source of the workspace identifier. The default keeps every
// existing installation and its stored rows valid; multi-tenant isolation is a
// later roadmap item, so changing this value on an existing installation is not
// supported (stored rows are keyed by the workspace id).
export const WORKSPACE_ID = (process.env.AEROPLAN_WORKSPACE_ID || "maintenance-department").trim();
