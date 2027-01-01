// Recommendation 5.4: strict TypeScript types for the core domain entities.
// These replace the pervasive `any` usage with proper interfaces, starting with
// the most commonly accessed data structures. Adoption is gradual — existing
// components can keep using `any` while new code uses these types.

// ─── Session & Permissions ───────────────────────────────────────────────
export type Role='admin'|'planner'|'reviewer'|'approver'|'viewer';
export type Permission='manage_technical'|'manage_documents'|'manage_inventory'|'import_data'|'edit_planning'|'record_acceptance'|'log_usage'|'request_correction'|'record_execution'|'edit_program'|'read'|'edit_aircraft'|'edit_task'|'configure'|'manage_members'|'audit'|'submit'|'review'|'approve'|'close';

export interface AircraftScope{mode:'restricted'|'open';aircraftIds?:string[];modelIds?:string[]}

export interface Session{
 userId:string;
 email:string;
 role:Role;
 permissions:Permission[];
 isOwner?:boolean;
 workspace?:string;
 authProvider?:'local'|'external';
 recoveryEpoch?:string;
 writeMode?:'open'|'maintenance';
 aircraftScope?:AircraftScope;
}

// ─── Aircraft ────────────────────────────────────────────────────────────
export type FleetStatus='in_service'|'stored'|'withdrawn'|'maintenance'|'scrapped';
export type ProfileStatus='draft'|'verified';

export interface AircraftData{
 name:string;
 model?:string;
 manufacturer?:string;
 family?:string;
 variant?:string;
 catalogVersion?:number;
 catalogRefs?:Record<string,string>;
 catalogSnapshot?:Record<string,unknown>;
 msn?:string;
 registrationCountry?:string;
 authority?:string;
 manufactureDate?:string;
 deliveryDate?:string;
 acceptanceDate?:string;
 acceptedBy?:string;
 operatorEntryDate?:string;
 serviceDate?:string;
 serviceHours?:string|number;
 serviceCycles?:string|number;
 hours?:string|number;
 cycles?:string|number;
 counterAsOf?:string;
 counterSource?:string;
 counterConfirmed?:boolean;
 counterEvidenceVersionId?:string;
 // 0.39.0 — opening balance evidence: list of document_versions.versionId
 // attached via /api/aircraft-opening-balance. Each entry is a file (PDF/PNG/
 // JPG/DOCX/XLSX) that proves where the opening FH/FC values came from at
 // counterAsOf. Kept separate from counterEvidenceVersionId (which links to a
 // published library document) so direct uploads work even before the library
 // document workflow is completed.
 counterEvidenceFileIds?:string[];
 // 0.69.x — document type per uploaded evidence file: versionId → type code
 // from OPENING_BALANCE_DOC_TYPES in lib/opening-balance-files. Optional on
 // purpose: cards verified before this version carry no mapping and keep their
 // status; the form asks for types before their next activation.
 counterEvidenceTypes?:Record<string,string>;
 fleetStatus?:FleetStatus;
 profileStatus?:ProfileStatus;
 profileVerifiedAt?:string;
 profileVerifiedEmail?:string;
 profileChangeReason?:string;
 operator?:string;
 owner?:string;
 maintenanceBase?:string;
 currentLocation?:string;
 notes?:string;
 fleetNumber?:string;
 icaoType?:string;              // ICAO 4-letter type designator (e.g., B738, A320, E190)
 engineModel?:string;           // engine type/model (e.g., CFM56-7B26, V2527-A5, GE CF34-8E)
 engineSerial?:string;          // engine serial number
 apuModel?:string;              // APU model (e.g., Honeywell 131-9B, APS 2300)
 apuSerial?:string;             // APU serial number
 phaseInDate?:string;           // phase-in date (entry into lease/operation)
 phaseOutDate?:string;          // phase-out date (planned or actual exit)
 mtow?:number;                  // Maximum Takeoff Weight in kg
 marketValue?:number|null;      // Asset valuation: market value
 bookValue?:number|null;        // Asset valuation: book value
 valuationDate?:string;         // Asset valuation date
 valuationSource?:string;       // Asset valuation source
 nextAirworthinessReview?:string; // Next airworthiness review date (ARC) — optional, jurisdiction-dependent
 custom?:Record<string,unknown>;
 _revision?:string;
 usageOpening?:boolean;
 counterSnapshot?:{hours:string;cycles:string;asOf:string;reference:string};
}

export interface AircraftRecord{id:string;kind:'aircraft';data:AircraftData;etag?:string;updated?:string}

// ─── Task & Approval ────────────────────────────────────────────────────
export type ReviewState='draft'|'submitted'|'reviewed'|'approved';
export type TaskStatus='open'|'closed'|'withdrawn';
export type ApprovalMode='three_person'|'two_person';
export type TaskRisk='routine'|'technical';

export interface TaskPolicy{
 schemaVersion:1;
 routineMode:ApprovalMode;
 technicalMode:ApprovalMode;
 reviewerRoles:Role[];
 approverRoles:Role[];
 requireDocument:boolean;
 procedureReference:string;
 changeReason:string;
 combinedAcknowledged:boolean;
}

export interface TaskApproval{
 version:1;
 requestId:string;
 settingId:string;
 policy:TaskPolicy;
 mode:ApprovalMode;
 risk:TaskRisk;
 legacy?:boolean;
 createdAt:string;
 contributors:string[];
 contentHash:string;
 technicalHash:string;
 baselineTechnicalHash:string|null;
 decision:{combined:boolean;actorId:string;actorRole:Role;at:string;confirmations:{identityAndApplicability:boolean;limitsAndSource:boolean;evidenceAndChanges:boolean};note:string}|null;
 evidence:{id:string;etag:string;versionId:string;digest:string;fileName:string;revision:string}[];
}

export interface TaskSchedule{sequence:number;nextTaskId?:string|null}

export interface ProgramSnapshot{programCode:string;revision:string|number;taskCode:string;sourceReference?:string;sourceRevision?:string}

export interface TaskData{
 name:string;
 reference?:string;
 aircraftId:string;
 programRevisionId?:string;
 programTaskCode?:string;
 programSnapshot?:ProgramSnapshot;
 date?:string;
 hours?:string|number;
 cycles?:string|number;
 status:TaskStatus;
 reviewState?:ReviewState;
 administrativeNote?:string;
 schedule?:TaskSchedule;
 taskApproval?:TaskApproval;
 modifiedBy?:string;
 submittedBy?:string|null;
 reviewedBy?:string|null;
 approvedBy?:string|null;
 closedBy?:string;
 closedAt?:string;
 completionId?:string;
 nextTaskId?:string|null;
 planningApprovalOrigin?:{type:'opening_status'|'accomplishment';id:string};
 custom?:Record<string,unknown>;
 _revision?:string;
}

import type {Limit} from './program';

export interface TaskRecord{id:string;kind:'task';data:TaskData;etag?:string;updated?:string}

// ─── Program ──────────────────────────────────────────────────────────────
export interface ProgramTaskDefinition{code:string;title:string;reference?:string;first:Limit;repeat:Limit}

export interface ProgramData{
 aircraftIds:string[];
 tasks:ProgramTaskDefinition[];
 [key:string]:unknown;
}

export interface ProgramRevision{id:string;code:string;revision:string|number;state:'approved'|'superseded'|'draft';data:ProgramData}

// ─── Execution (Accomplishment) ──────────────────────────────────────────
export type ExecutionState='draft'|'submitted'|'reviewed'|'approved';

export interface ExecutionData{
 date:string;
 hours?:string|number;
 cycles?:string|number;
 reference:string;
 performedBy:string;
 method?:string;
 organisation?:string;
 evidenceVersionIds?:string[];
}

export interface Accomplishment{
 id:string;
 task_id:string;
 data:ExecutionData;
 state:ExecutionState;
 correctionId?:string;
 etag?:string;
}

// ─── Assignment ──────────────────────────────────────────────────────────
export interface AssignmentData{
 targetType:'task'|'package';
 targetId:string;
 primaryUserId?:string;
 primaryEmail?:string;
 backupUserId?:string;
 backupEmail?:string;
 shiftLabel?:string;
}

export interface AssignmentRecord{id:string;data:AssignmentData}

// ─── Generic record ──────────────────────────────────────────────────────
export type RecordKind='aircraft'|'task'|'field'|'package'|'component'|'movement';
export interface GenericRecord{id:string;kind:RecordKind;data:Record<string,unknown>;etag?:string;updated?:string}

// ─── Audit ───────────────────────────────────────────────────────────────
export interface AuditEntry{id:string;action:string;created:string}

// ─── Paging ──────────────────────────────────────────────────────────────
export interface Paging{total?:number;page?:number;counts?:{tasks?:number;open?:number;overdue?:number;soon?:number;[key:string]:number|undefined}}
