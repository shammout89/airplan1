'use client';
import dynamic from 'next/dynamic';
const ProgramDefinitionPicker = dynamic(() => import('./components/ProgramDefinitionPicker'));
const CompanySetup = dynamic(() => import('./components/CompanySetup'));
const DataExport = dynamic(() => import('./components/DataExport'));
import {currentRelease} from '../lib/release';
import {BackupHealth} from './components/FullBackups';
const PowerUnits = dynamic(() => import('./components/PowerUnits'));
const Defects = dynamic(() => import('./components/Defects'));
const ElectronicTechnicalLog = dynamic(() => import('./components/ElectronicTechnicalLog'));
const ReturnToLessorPackage = dynamic(() => import('./components/ReturnToLessorPackage'));
const Webhooks = dynamic(() => import('./components/Webhooks'));
import Services,{Notifications} from './components/Services';
// Reliability carries the only charting library in the product (recharts).
// Loading it as its own chunk keeps that weight out of the first paint; the
// tab renders the real component on the server, so nothing is hidden from
// search engines or from the first HTML a client receives.
const Reliability = dynamic(() => import('./components/Reliability'));
import AircraftFields from './components/AircraftFields';
import AircraftDateInput from './components/AircraftDateInput';
import {AircraftCatalogProvider} from './components/AircraftCatalogProvider';
const SettingsHub = dynamic(() => import('./components/SettingsHub'));
const IngestTokens = dynamic(() => import('./components/IngestTokens'));
// Tab bodies that are large and not needed for the first paint are loaded as
// their own chunks. They still render on the server (no ssr:false).
const Leasing = dynamic(() => import('./components/Leasing'));
const RepairPools = dynamic(() => import('./components/RepairPools'));
const FieldWork = dynamic(() => import('./components/FieldWork'));
const FleetPlanning = dynamic(() => import('./components/FleetPlanning'));
const AircraftReferences = dynamic(() => import('./components/AircraftReferences'));
const TaskTable = dynamic(() => import('./components/TaskTable'));
const TaskFormWizard = dynamic(() => import('./components/TaskFormWizard'));
const ExecutionList = dynamic(() => import('./components/ExecutionList'));
const AircraftGrid = dynamic(() => import('./components/AircraftGrid'));
const AirworthinessDirectives = dynamic(() => import('./components/AirworthinessDirectives'));
const AircraftCertificates = dynamic(() => import('./components/AircraftCertificates'));
import LoadingSkeleton from './components/LoadingSkeleton';
import ErrorBoundary from './components/ErrorBoundary';
import {navigationIcons} from './shared-constants';
import {useLanguage} from './components/LanguageProvider';
import {navLabel,stateLabel,t,tr,currentLang,sectionLabel,settingsTitle,settingsDescription} from '../lib/i18n';
import {mainNavigation,permittedSettings} from '../lib/settings-navigation';
import {groupForTab,groupNavigation} from '../lib/navigation-groups';
import {sectionForTab,sectionNavigation,visibleSectionTabs,defaultTabForSection,sectionSpec} from '../lib/sections-navigation';
import {parseNavUrl,pushNavUrl,replaceNavUrl} from '../lib/nav-url';
import {invalidateCache} from './data-cache';
import {useNavStore} from '../lib/nav-store';
import GlobalSearch from './components/GlobalSearch';
import NotificationBell from './components/NotificationBell';
import {buildActionInbox} from '../lib/action-inbox';
import AttachmentCategoriesField from './components/AttachmentCategoriesField';
const ActionInbox = dynamic(() => import('./components/ActionInbox'));
const ForecastPanel = dynamic(() => import('./components/ForecastPanel'));
import AssignmentModal from './components/AssignmentModal';
import {aircraftPlanningReady,aircraftPlanningBlock,fleetStates} from '../lib/aircraft';
import {describeAircraftScope} from '../lib/aircraft-scope';
import {apiFetch,setDataEpoch} from './client-fetch';
import {useEffect,useRef,useState,type KeyboardEvent as ReactKeyboardEvent} from 'react';
import {Plane,LayoutDashboard,ClipboardList,Settings2,History,Plus,Search,ArrowUpLeft,X,Check,SlidersHorizontal,Download,Activity,ChevronDown,ChevronLeft,UserCheck,PackagePlus} from 'lucide-react';
const Team = dynamic(() => import('./components/Team'));
import LocalSessionControls from './components/LocalSessionControls';
const Programs = dynamic(() => import('./components/Programs'));
import {executionStates} from './components/executionStates';
const Execution = dynamic(() => import('./components/Execution'));
const Operations = dynamic(() => import('./components/Operations'));
const Acceptance = dynamic(() => import('./components/Acceptance'));
const Recovery = dynamic(() => import('./components/Recovery'));
const Documents = dynamic(() => import('./components/Documents'));
const Technical = dynamic(() => import('./components/Technical'));
const Inventory = dynamic(() => import('./components/Inventory'));
const Imports = dynamic(() => import('./components/Imports'));
const TaskApprovalDialog = dynamic(() => import('./components/TaskApprovalDialog'));
import {taskMode,taskReviewLabel} from '../lib/task-approval';
import {computeTaskWorkflowGuide} from '../lib/task-workflow-guide';
const Configuration = dynamic(() => import('./components/Configuration'));
const TaskApprovalPolicy = dynamic(() => import('./components/TaskApprovalPolicy'));
const Insights = dynamic(() => import('./components/Insights'));
const CustomFields = dynamic(() => import('./components/CustomFields'));
const Planning = dynamic(() => import('./components/Planning'));
import {TrendingUp,Layers,Boxes,PackageCheck} from 'lucide-react';
import {PlaneTakeoff,FilePenLine,ClipboardCheck} from 'lucide-react';
import {CheckCircle2} from 'lucide-react';
import {BookOpen} from 'lucide-react';
import {applies,describeLimit} from '../lib/program';
import {roleLabels} from '../lib/permissions';
import {ApprovalAccessProvider} from './components/ApprovalAccess';
import {roleLabel} from '../lib/i18n';
import {Users} from 'lucide-react';
import {due} from '../lib/due';
// labels, navigationIcons, states are now imported from ./shared-constants (Recommendation 5.1)
export default function Page(){const {lang,setLang}=useLanguage();const [exportContext,setExportContext]=useState<any>({view:'dashboard',page:1,query:'',status:'all',totalTasks:0,matchingTasks:0});const [paging,setPaging]=useState<any>(null),[page,setPage]=useState(1),[aircraftLocks,setAircraftLocks]=useState<any>({counters:[],baseline:[]});
 const [approvalDialog,setApprovalDialog]=useState<any>(null);
 const [session,setSession]=useState<any>(null);const [settingsSection,setSettingsSection]=useState<string|null>('policy');const [settingsTopic,setSettingsTopic]=useState<string|null>(null);const [settings,setSettings]=useState<any[]>([]);const [inventoryItems,setInventoryItems]=useState<any[]>([]);const [technical,setTechnical]=useState<any>({items:[],matrix:[],targets:[],tasks:[],completions:[],evidence:[]});
 const layoutOrder=(entity:string)=>settings.find(s=>s.kind==='layout'&&s.code===entity)?.data.order||[];
 const fieldOrder=(key:string)=>{const order=layoutOrder(modal?.kind||'aircraft');return order.includes(key)?order.indexOf(key):0};
 const [planning,setPlanning]=useState<any>({items:[],forecasts:[],components:[]});
 async function loadPlanning(){const r=await apiFetch('/api/planning');const j:any=await r.json();if(!r.ok)throw Error(j.error);setPlanning(j);}
 const [operations,setOperations]=useState<any>({flights:[],corrections:[],effectiveValues:[]});
 async function loadOperations(){const r=await apiFetch('/api/operations?limit=100');const j:any=await r.json();if(!r.ok)throw Error(j.error);setOperations(j);}
 const [executionId,setExecutionId]=useState<string|null>(null);
 const [entries,setEntries]=useState<any[]>([]);
 const [programs,setPrograms]=useState<any[]>([]);
 async function loadExecutions(){const r=await apiFetch('/api/execution');const j:any=await r.json();if(!r.ok)throw Error(j.error);setEntries(j.accomplishments);}
 async function loadPrograms(){const r=await apiFetch('/api/programs?summary=1');const j:any=await r.json();if(!r.ok)throw Error(j.error);setPrograms(j.revisions);}
 const can=(p:string)=>session?.permissions?.includes(p)||false;
 const [tab,setTab]=useState('settings'),[section,setSection]=useState<string>('settings'),[rows,setRows]=useState<any[]>([]),[logs,setLogs]=useState<any[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[modal,setModal]=useState<any>(null),[form,setForm]=useState<any>({}),[saving,setSaving]=useState(false),[toast,setToast]=useState(''),[formError,setFormError]=useState('');
 const aircraft=rows.filter(r=>r.kind==='aircraft'),tasks=rows.filter(r=>r.kind==='task'),fields=rows.filter(r=>r.kind==='field');
 async function loadDependencies(key:string){const jobs:any[]=[];if(['task','program','documents','execution'].includes(key))jobs.push(loadPrograms());if(['execution','corrections','documents'].includes(key))jobs.push(loadExecutions());if(['usage','corrections','documents'].includes(key))jobs.push(loadOperations());if(['forecast','packages','resources','components','documents','inventory'].includes(key))jobs.push(loadPlanning());if(key==='technical'){jobs.push((async()=>{const r=await apiFetch('/api/technical'),j:any=await r.json();if(!r.ok)throw Error(j.error);setTechnical(j)})())}if(key==='documents')jobs.push((async()=>{const [u,d]=await Promise.all([apiFetch('/api/units'),apiFetch('/api/defects')]);const uj:any=await u.json(),dj:any=await d.json();if(!u.ok||!d.ok)throw Error(uj.error||dj.error);setLinkedTargets([...uj.events,...dj.items].map((r:any)=>({type:r.kind,id:r.id,label:r.data.reference||r.data.title||r.code})))})(),(async()=>{const r=await apiFetch('/api/inventory'),j:any=await r.json();if(!r.ok)throw Error(j.error);setInventoryItems(j.items)})());if(['forecast','packages','documents','inventory','corrections','execution'].includes(key))jobs.push((async()=>{const r=await apiFetch('/api/data?view=selectors'),j:any=await r.json();if(!r.ok)throw Error(j.error);setSelectors(j.records)})());await Promise.all(jobs)}
 const [selectors,setSelectors]=useState<any[]>([]),[linkedTargets,setLinkedTargets]=useState<any[]>([]);
 const [assignments,setAssignments]=useState<any[]>([]),[searchOpen,setSearchOpen]=useState(false),[flightFocus,setFlightFocus]=useState<string|null>(null),[onlyMyTasks,setOnlyMyTasks]=useState(false),[selectedTaskIds,setSelectedTaskIds]=useState<string[]>([]),[assignmentTarget,setAssignmentTarget]=useState<any>(null),[draftPackagePreset,setDraftPackagePreset]=useState<{aircraftId:string,taskIds:string[]}|null>(null);
 const [expandedGroups,setExpandedGroups]=useState<Record<string,boolean>>({daily:true,planning:true,engineering:false,execution:false,governance:false,other:false});
 async function refresh(quiet=false){if(!quiet)setLoading(true);try{const dataContext={view:tab,page,query:tab==='task'?query:'',status:tab==='task'?filter:'all'};const parameters=new URLSearchParams({view:'workspace',page:String(dataContext.page),q:dataContext.query,status:dataContext.status});const r=await apiFetch('/api/data?'+parameters),j:any=await r.json();if(!r.ok)throw Error(j.error);setRows(j.records);setAssignments(j.assignments||[]);if(Array.isArray(j.accomplishments))setEntries(j.accomplishments);setPaging(j.paging);setExportContext({...dataContext,totalTasks:j.paging?.counts.tasks??0,matchingTasks:j.paging?.total??0});setAircraftLocks(j.aircraftLocks);setLogs(j.audit);setSession(j.session);setDataEpoch(j.session.recoveryEpoch);window.dispatchEvent(new Event('approval-access-refresh'));const settingsResponse=await apiFetch('/api/settings'),settingsData:any=await settingsResponse.json();if(!settingsResponse.ok)throw Error(settingsData.error);setSettings(settingsData.settings);await loadDependencies(tab);setError('')}catch(e:any){setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{const parsed=parseNavUrl();if(parsed.section==='settings'&&parsed.settingsSection){setTab('settings');setSection('settings');setSettingsSection(parsed.settingsSection);setSettingsTopic(parsed.settingsTopic??null)}else if(parsed.section&&parsed.section!=='dashboard'){setSection(parsed.section);setSettingsSection(null);setSettingsTopic(null);if(parsed.tab)setTab(parsed.tab);else{const hasSettings=!!permittedSettings(session).length,hasServices=!!(session?.isOwner&&session?.authProvider==='local');const first=defaultTabForSection(parsed.section,mainNavigation(session),hasSettings,hasServices);if(first)setTab(first)}}else{setTab('settings');setSection('settings');setSettingsSection('policy')}refresh()},[]);
 // Recommendation 2: listen for browser back/forward (popstate) and restore nav state from URL.
 useEffect(()=>{const onPop=()=>{const parsed=parseNavUrl();if(parsed.section==='settings'&&parsed.settingsSection){setTab('settings');setSection('settings');setSettingsSection(parsed.settingsSection);setSettingsTopic(parsed.settingsTopic??null)}else if(parsed.section&&parsed.section!=='dashboard'){setSection(parsed.section);setSettingsSection(null);setSettingsTopic(null);setTab(parsed.tab||'dashboard')}else{setTab('settings');setSection('settings');setSettingsSection('policy')}setQuery('');setFilter('all');setSelectedTaskIds([]);refresh(true)};window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop)},[]);
 useEffect(()=>{const onKey=(e:KeyboardEvent)=>{
  // Ctrl+K / Cmd+K: global search (existing)
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setSearchOpen(true);return}
  // Skip shortcuts when typing in an input/textarea/select or when a modal/dialog is open
  const target=e.target as HTMLElement;
  if(target&&(target.tagName==='INPUT'||target.tagName==='TEXTAREA'||target.tagName==='SELECT'||target.isContentEditable))return;
  if(modal||searchOpen||approvalDialog||executionId||assignmentTarget)return;
  // g d: go to dashboard
  if(e.key==='d'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){navSection('dashboard');return}
  // g a: go to fleet (aircraft)
  if(e.key==='a'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){navSection('fleet');return}
  // g t: go to tasks
  if(e.key==='t'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){navSection('plan');return}
  // n: new task (when on task tab and user can edit)
  if(e.key==='n'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&tab==='task'&&can('edit_task')){e.preventDefault();open('task');return}
 };window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[modal,searchOpen,approvalDialog,executionId,assignmentTarget,tab,session]);
 // Dialog keyboard behaviour for the entity modal (aircraft/task/custom field): focus enters the
 // dialog on open, Escape closes it unless a combobox popup is handling the key, Tab stays inside
 // the dialog, and closing returns focus to the control that opened it. Before this, Tab from the
 // last field moved to the sidebar behind the overlay and Escape did nothing.
 const modalRef=useRef<HTMLElement|null>(null),modalReturn=useRef<HTMLElement|null>(null),savingRef=useRef(false);
 savingRef.current=saving;
 const modalOpen=!!modal;
 useEffect(()=>{if(!modalOpen)return;modalReturn.current=document.activeElement as HTMLElement|null;modalRef.current?.focus();return()=>{modalReturn.current?.focus?.()}},[modalOpen]);
 const modalKey=(e:ReactKeyboardEvent<HTMLElement>)=>{
  if(e.key==='Escape'){if(e.defaultPrevented||savingRef.current||document.querySelector('[role="listbox"]'))return;e.preventDefault();setModal(null);return}
  if(e.key!=='Tab'||!modalRef.current)return;
  const list=[...modalRef.current.querySelectorAll<HTMLElement>('button,input,select,textarea,a[href]')].filter(el=>!el.hasAttribute('disabled')&&el.offsetParent!==null);
  if(!list.length)return;
  const first=list[0],last=list[list.length-1],active=document.activeElement;
  if(e.shiftKey&&(active===first||active===modalRef.current)){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&active===last){e.preventDefault();first.focus()}
 };
 // Recommendation 5.3: mirror local nav/session state into the Zustand store so child
 // components can access it via useNavStore() without prop drilling. page.tsx remains
 // the source of truth; the store is a read-only mirror updated via these effects.
 useEffect(()=>{useNavStore.getState().setSession(session)},[session]);
 useEffect(()=>{useNavStore.getState().setTab(tab)},[tab]);
 useEffect(()=>{useNavStore.getState().setSection(section)},[section]);
 useEffect(()=>{useNavStore.getState().setSettingsSection(settingsSection)},[settingsSection]);
 useEffect(()=>{useNavStore.getState().setQuery(query)},[query]);
 useEffect(()=>{useNavStore.getState().setFilter(filter)},[filter]);
 useEffect(()=>{useNavStore.getState().setOnlyMyTasks(onlyMyTasks)},[onlyMyTasks]);
 useEffect(()=>{const g=groupForTab(tab);setExpandedGroups(prev=>prev[g]?prev:{...prev,[g]:true})},[tab]);
 useEffect(()=>{const t=setTimeout(()=>{if(session)refresh(true)},250);return()=>clearTimeout(t)},[tab,page,query,filter,session?.userId]);
 async function fullTask(id:string){const r=await apiFetch('/api/data?view=record&id='+encodeURIComponent(id)),j:any=await r.json();if(!r.ok)throw Error(j.error);setRows(old=>[...old.filter(r=>r.id!==id),j.record]);return j.record}
 async function showExecution(id:string){try{await fullTask(id);await Promise.all([loadPrograms(),loadExecutions(),loadOperations()]);setExecutionId(id)}catch(e:any){setToast(e.message)}}
 useEffect(()=>{setFormError('')},[form]);
 function open(kind:string,row?:any){setFormError('');if(kind==='task')loadPrograms().catch(e=>setToast(e.message));setModal({kind,id:row?.id});setForm(row?.data|| (kind==='aircraft'?{name:'',model:'',manufacturer:'',catalogVersion:1,catalogRefs:{},catalogSnapshot:{},msn:'',hours:'',cycles:'',counterAsOf:'',counterSource:'',counterConfirmed:false,fleetStatus:'',profileStatus:'draft',custom:{}}:kind==='task'?{name:'',aircraftId:aircraft.find(a=>aircraftPlanningReady(a.data))?.id||'',reference:'',date:'',hours:'',cycles:'',status:'open',custom:{}}:{label:'',entity:'aircraft',type:'text',required:false,options:''}));}
 function invalidAircraftForm(e:any){const lang=currentLang();if(modal?.kind!=='aircraft')return;const first=e.currentTarget.querySelector('input:invalid,select:invalid,textarea:invalid');if(e.target!==first)return;const title=first.getAttribute('aria-label')||first.labels?.[0]?.querySelector('.aircraft-field-label')?.textContent?.replace(/\*/g,'').trim()||first.labels?.[0]?.textContent?.trim()||t(lang,"pc9acda61","الحقل");setFormError(t(lang,"p0fe5f5d1","راجع ")+title+': '+first.validationMessage);first.scrollIntoView?.({block:'nearest'});}
 async function save(e:any){const lang=currentLang();e.preventDefault();if(modal?.kind==='aircraft'&&saving)return;setFormError('');setSaving(true);try{let payloadForm={...form};if(modal.id&&(modal.kind==='aircraft'||modal.kind==='task')){try{const ar=await apiFetch('/api/attachments?kind='+modal.kind+'&recordId='+modal.id);const aj:any=await ar.json();if(ar.ok&&Array.isArray(aj.attachments))payloadForm={...payloadForm,attachments:aj.attachments};}catch{}}const r=await apiFetch('/api/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...modal,data:payloadForm,lang:currentLang(),...(modal.kind==='aircraft'&&e.nativeEvent?.submitter?.value==='activateAircraft'?{action:'activateAircraft'}:{})})});const j:any=await r.json();if(!r.ok)throw Error(j.error);invalidateCache('/api/data');setModal(null);await refresh();setToast(t(lang,"pc34759d2","تم حفظ التغييرات في قاعدة البيانات"));setTimeout(()=>setToast(''),4000)}catch(e:any){if(modal?.kind==='aircraft')setFormError(e.message||t(lang,"p36416347","تعذر حفظ الطائرة. أعد المحاولة."));else setToast(e.message)}finally{setSaving(false)}}
 // 0.37.1 — Auto-save the aircraft as a draft (no planning activation) so the user
 // can upload opening-balance evidence documents before the aircraft is saved.
 // Returns the new record id on success; undefined on failure (formError is set).
 // Mirrors save() but: keeps the modal open, updates modal.id to the new id so
 // subsequent operations treat this as an edit, and does NOT activate planning.
 async function saveDraftForUpload():Promise<string|undefined>{const lang=currentLang();if(modal?.kind!=='aircraft'||saving)return undefined;if(modal.id)return modal.id;setFormError('');setSaving(true);try{const r=await apiFetch('/api/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'aircraft',data:form,lang:currentLang()})});const j:any=await r.json();if(!r.ok)throw Error(j.error);invalidateCache('/api/data');if(j.id){setModal({...modal,id:j.id})}await refresh(true);return j.id||modal.id}catch(e:any){setFormError(e.message||t(lang,"p3e0e2674","تعذّر حفظ المسودة تلقائيًا. أعد المحاولة."));return undefined}finally{setSaving(false)}}
 async function workflow(t:any,action:string){setApprovalDialog({id:t.id,action})}
 const status=(t:any)=>due(t.data,aircraft.find(a=>a.id===t.data.aircraftId)?.data);
 const counts={overdue:paging?.counts.overdue||0,soon:paging?.counts.soon||0};
 const findAssignment=(targetType:'task'|'package',targetId:string)=>assignments.find((a:any)=>a.data?.targetType===targetType&&a.data?.targetId===targetId);
 const isAssignedToMe=(targetType:'task'|'package',targetId:string)=>{const a=findAssignment(targetType,targetId)?.data;return Boolean(a&&session?.userId&&(a.primaryUserId===session.userId||a.backupUserId===session.userId))};
 function nav(navKey:string,topic?:string|null){const lang=currentLang();if(['field','team','audit','recovery','catalog','policy','company','ingest'].includes(navKey)){if(!permittedSettings(session).some(s=>s.id===navKey)){setToast(t(lang,"p33d5758d","هذا القسم غير متاح بصلاحياتك"));return}setTab('settings');setSettingsSection(navKey);setSettingsTopic(navKey==='field'?topic??null:null);setSection('settings');pushNavUrl({section:'settings',tab:'settings',settingsSection:navKey,settingsTopic:navKey==='field'?topic??null:null})}else{setTab(navKey);setSection(sectionForTab(navKey));setSettingsTopic(null);if(navKey==='settings')setSettingsSection(null);pushNavUrl({section:sectionForTab(navKey),tab:navKey,settingsSection:null,settingsTopic:null})}setQuery('');setFilter('all');setOnlyMyTasks(false);setSelectedTaskIds([])}
 // Recommendation 1: navigate to a SECTION (opens with its first visible internal tab, or the section's standalone view)
 function navSection(secId:string){const lang=currentLang();if(secId==='settings'){if(!permittedSettings(session).length){setToast(t(lang,"pba4f6912","الإعدادات غير متاحة بصلاحياتك"));return}setTab('settings');setSettingsSection(null);setSettingsTopic(null);setSection('settings');pushNavUrl({section:'settings',tab:'settings',settingsSection:null,settingsTopic:null})}else if(secId==='dashboard'){setTab('dashboard');setSection('dashboard');setSettingsTopic(null);pushNavUrl({section:'dashboard',tab:'dashboard',settingsSection:null,settingsTopic:null})}else{const first=defaultTabForSection(secId,mainNavigation(session),!!permittedSettings(session).length,!!(session?.isOwner&&session?.authProvider==='local'));if(!first){setToast(t(lang,"p33d5758d","هذا القسم غير متاح بصلاحياتك"));return}setTab(first);setSection(secId);setSettingsSection(null);setSettingsTopic(null);pushNavUrl({section:secId,tab:first,settingsSection:null,settingsTopic:null})}setQuery('');setFilter('all');setOnlyMyTasks(false);setSelectedTaskIds([])}
 function handleSearchSelect(res:any){setSearchOpen(false);if(res.kind==='navigation'){nav(res.tab);return}if(res.kind==='settings'){if(res.settingsTopic)nav('field',res.settingsTopic);else if(res.settingsSection)nav(res.settingsSection);return}if(res.kind==='aircraft'){nav('aircraft');const plane=aircraft.find(a=>a.id===res.recordId);if(plane)open('aircraft',plane);return}if(res.kind==='task'){nav('task');const task=tasks.find(t=>t.id===res.recordId);if(task)open('task',task);else if(res.recordId)fullTask(res.recordId).then(t=>open('task',t)).catch(()=>{});return}if(res.kind==='flight'){setFlightFocus(res.recordId||null);nav('usage');return}nav(res.tab)}
 function handleInboxAction(item:any){if(item.entityType==='task'){if(['execute_overdue','execute_submit','execute_review','execute_approve'].includes(item.actionKind)){showExecution(item.entityId);return}if(['submit','review','approve'].includes(item.actionKind)){setApprovalDialog({id:item.entityId,action:item.actionKind});return}}nav(item.tab)}
 // Recommendation 5: compute the bulk workflow action available for the currently selected tasks.
 // Returns {action,label,count} when ALL selected tasks share the same reviewState and the user
 // has the permission + independence to act on them; otherwise null.
 function computeBulkAction():{action:string,label:string,count:number}|null{
  if(selectedTaskObjects.length<2)return null;
  const states=new Set(selectedTaskObjects.map(t=>t.data.reviewState||'draft'));
  if(states.size!==1)return null;
  const st=[...states][0];
  const isContributor=(t:any)=>[...(t.data.taskApproval?.contributors||[]),t.data.modifiedBy,t.data.submittedBy].includes(session?.userId);
  const anyContributor=selectedTaskObjects.some(isContributor);
  if(st==='draft'&&can('submit'))return{action:'submit',label:t(lang,"p628cd9a6","إرسال للمراجعة ({a})",{a:selectedTaskObjects.length}),count:selectedTaskObjects.length};
  if(st==='submitted'&&can('review')&&!anyContributor){
   // review only available in three_person mode; in two_person the approver reviews+approves together
   const allTwoPerson=selectedTaskObjects.every(t=>taskMode(t.data)==='two_person');
   if(!allTwoPerson)return{action:'review',label:t(lang,"pb3cd3fb1","مراجعة ({a})",{a:selectedTaskObjects.length}),count:selectedTaskObjects.length};
  }
  if(st==='reviewed'&&can('approve')&&!anyContributor){
   const allThreePerson=selectedTaskObjects.every(t=>taskMode(t.data)==='three_person');
   if(allThreePerson)return{action:'approve',label:t(lang,"p896b64dd","اعتماد ({a})",{a:selectedTaskObjects.length}),count:selectedTaskObjects.length};
  }
  if(st==='submitted'&&can('approve')&&!anyContributor){
   const allTwoPerson=selectedTaskObjects.every(t=>taskMode(t.data)==='two_person');
   if(allTwoPerson)return{action:'approve',label:t(lang,"pf1881e1e","مراجعة واعتماد ({a})",{a:selectedTaskObjects.length}),count:selectedTaskObjects.length};
  }
  return null;
 }
 async function bulkWorkflow(action:string){const lang=currentLang();const bulkAction=computeBulkAction();if(!bulkAction)return;setSaving(true);setToast('');try{const r=await apiFetch('/api/workflow/bulk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids:selectedTaskObjects.map(t=>t.id),action})}),j:any=await r.json();if(!r.ok)throw Error(j.error);invalidateCache('/api/data');invalidateCache('/api/workflow');const ok=j.summary.succeeded,fail=j.summary.failed;setSelectedTaskIds([]);await refresh();setToast(t(lang,'pa13e6c68','اكتمل الإجراء الجماعي: {a} نجح{b}',{a:ok,b:fail>0?t(lang,'pSep01',' · {a} failed (see the log)',{a:fail}):''}));setTimeout(()=>setToast(''),6000)}catch(e:any){setToast(e.message)}finally{setSaving(false)}}
 // Recommendation 7: inline edit a single field of a task without opening the modal.
 // Fetches the current full task data, changes one field, and POSTs to /api/data.
 // The server's prepareTaskApproval runs as usual — for draft tasks with no prior approval,
 // this is a fast no-op (unchanged hash). For approved tasks it would reset approval, so the
 // UI only allows inline edits on draft tasks (see canInlineEdit in TaskTable).
 async function inlineEdit(taskId:string,key:string,value:string){const lang=currentLang();const task=rows.find(r=>r.id===taskId);if(!task)return;setSaving(true);setToast('');try{const newData={...task.data,[key]:value};const r=await apiFetch('/api/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'task',data:newData,id:taskId})}),j:any=await r.json();if(!r.ok)throw Error(j.error);invalidateCache('/api/data');await refresh();setToast(t(lang,"pcb321e80","تم تحديث المهمة"));setTimeout(()=>setToast(''),3000)}catch(e:any){setToast(e.message)}finally{setSaving(false)}}
 async function demo(){const lang=currentLang();setSaving(true);try{const r=await apiFetch('/api/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'aircraft',data:{name:'DEMO-001',notes:t(lang,"pea287611","بيانات افتراضية للتدريب فقط. أكمل الهوية من القوائم ومصدر العدادات قبل التحقق.")}})}),j:any=await r.json();if(!r.ok)throw Error(j.error);await refresh();setToast(t(lang,"pea66d8ee","أضيفت مسودة تدريب؛ أكمل بياناتها من القوائم في الأسطول"))}catch(e:any){setToast(e.message)}finally{setSaving(false)}}
 const input=(key:string,label:string,type='text',required=false)=><label style={{order:fieldOrder(key)}}>{label}{type==='date'?<AircraftDateInput aria-label={label} allowFuture required={required} value={form[key]??''} onChange={value=>setForm({...form,[key]:value})}/>:<input type={type} required={required} min={type==='number'?0:undefined} step={key==='cycles'?1:'any'} value={form[key]??''} readOnly={(modal?.kind==='task'&&!!form.programRevisionId&&['name','reference'].includes(key))||(modal?.kind==='aircraft'&&['hours','cycles'].includes(key)&&(!!form.usageOpening||tasks.some(t=>t.data.aircraftId===modal.id&&t.data.schedule)))} onChange={e=>setForm({...form,[key]:e.target.value})}/>}</label>;
 const selectedTaskObjects=tasks.filter(t=>selectedTaskIds.includes(t.id));
 const selectedAircraftIds=[...new Set(selectedTaskObjects.map(t=>t.data.aircraftId).filter(Boolean))];
 const canBuildPackageFromSelection=selectedTaskObjects.length>0&&selectedAircraftIds.length===1;
 const visibleTasks=onlyMyTasks?tasks.filter(t=>isAssignedToMe('task',t.id)):tasks;
 const myTasksCount=tasks.filter(t=>isAssignedToMe('task',t.id)).length;
 const liveActions=buildActionInbox({session,aircraft,tasks,accomplishments:entries,planningItems:planning.items||[],assignments});
 const navGroups=groupNavigation(mainNavigation(session));
 const navSections=sectionNavigation(mainNavigation(session),!!permittedSettings(session).length,!!(session?.isOwner&&session?.authProvider==='local')).filter(s=>s.id==='settings');
 const currentSectionSpec=sectionSpec(section);
 const currentSectionTabs=currentSectionSpec&&!currentSectionSpec.standalone?visibleSectionTabs(section,mainNavigation(session),!!(session?.isOwner&&session?.authProvider==='local')):[];
 const navigationItems=mainNavigation(session).map(key=>({key,label:navLabel(lang,key)}));
 const settingsItems=(lang:any):any=>([...permittedSettings(session).map(s=>({id:s.id,title:settingsTitle(lang,s.id),description:settingsDescription(lang,s.id)})),...(permittedSettings(session).some(s=>s.id==='field')?[{id:'airports',title:t(lang,"p25a352e5","المطارات"),description:t(lang,"p772d1c78","قائمة المطارات المستخدمة في ترحيل الرحلات (ICAO/IATA) — داخل تهيئة النظام."),topic:'airports'},{id:'directive_authorities',title:t(lang,"p3a6ebed9","الجهات المصدرة للتوجيهات"),description:t(lang,"p7afcd296","قائمة الجهات المصدرة المعتمدة للتوجيهات الإلزامية (FAA/EASA/GACA…) — داخل تهيئة النظام."),topic:'directive_authorities'}]:[])]);
 const taskTable=(subset:any[],selectable=false)=><TaskTable tasks={subset} aircraft={aircraft} entries={entries} programs={programs} assignments={assignments} session={session} selectable={selectable} selectedTaskIds={selectedTaskIds} onToggleSelect={(id:string,checked:boolean)=>setSelectedTaskIds(prev=>checked?[...prev,id]:prev.filter(x=>x!==id))} can={can} onWorkflow={(t:any,action:string)=>workflow(t,action)} onShowExecution={(id:string)=>showExecution(id)} onOpen={(kind:string,row?:any)=>open(kind,row)} onOpenApproval={(id:string)=>setApprovalDialog({id})} onAssign={(target:any)=>setAssignmentTarget(target)} onInlineEdit={inlineEdit}/>;
 return <AircraftCatalogProvider identity={session?.userId||''} epoch={session?.recoveryEpoch||''}><ApprovalAccessProvider><div className="app"><aside><div className="brand"><span className="brandicon"><Plane size={25}/></span><div>AeroPlan<small>MAINTENANCE PLANNING</small></div></div><div className="workspace">{session?.workspace||t(lang,"p81c6aa47","مساحة العمل")} <span>{t(lang,'label.version','الإصدار {a}',{a:currentRelease})}</span></div><nav aria-label={t(lang,"pcb75b656","القائمة الرئيسية")}>{navSections.map(sec=>{const Icon=navigationIcons[sec.icon]||LayoutDashboard;const isActive=section===sec.id;return <button type="button" key={sec.id} className={'nav-section-button'+(isActive?' active':'')} aria-current={isActive?'page':undefined} onClick={()=>navSection(sec.id)}><Icon size={19}/><span>{sectionLabel(lang,sec.id)}</span>{sec.id==='plan'&&<b>{paging?.counts.tasks??tasks.length}</b>}</button>})}</nav><div className="asidefoot"><span className="dot"/> {t(lang,"p4e744c37","مساحة مشتركة للدائرة")}<small>{t(lang,"pd916aad2","الإعدادات والبيانات محفوظة مركزيًا")}</small></div></aside><main><header><div className="crumb">{t(lang,"p81c6aa47","مساحة العمل")} <span>/</span> {currentSectionSpec?sectionLabel(lang,currentSectionSpec.id):navLabel(lang,tab)}{(currentSectionTabs.length>1&&tab!=='settings')&&<><span>/</span> {navLabel(lang,tab)}</>}</div><div className="user"><NotificationBell session={session} liveItems={liveActions} onAction={handleInboxAction} onNavigate={(next:string)=>nav(next)}/><button type="button" className="secondary global-search-trigger" onClick={()=>setSearchOpen(true)}><Search size={15}/> {t(lang,'header.search')} <kbd>Ctrl+K</kbd></button><select aria-label={t(lang,'lang.label')} value={lang} onChange={e=>setLang(e.target.value as any)} style={{maxWidth:120}}><option value="ar">{t(lang,"p9970632f","العربية")}</option><option value="en">English</option></select>{session?.authProvider==='local'&&<LocalSessionControls/>}<span className="avatar">AP</span> {roleLabel(lang,session?.role)||(loading?t(lang,"p25b65e8a","جارٍ التحقق"):t(lang,"p217215b7","غير مسجل"))}</div></header><div className="content"><div className="titleline"><div><div className="eyebrow">AIRCRAFT MAINTENANCE / PLANNING</div><h1>{navLabel(lang,tab)}</h1><p>{tab==='dashboard'?t(lang,"p5349c0bb","رؤية واضحة لأسطولك، ومهام الصيانة القادمة."):tab==='field'?t(lang,"pedafb70b","صمّم حقول العمل بما يناسب إجراءات دائرتك."):t(lang,"p38275efe","إدارة البيانات ومتابعة التغييرات من مكان واحد.")}</p></div>{['aircraft','task'].includes(tab)&&<div className="actions"><DataExport records={rows} context={exportContext} isOwner={session?.isOwner===true} disabled={loading||!session} onFullBackup={()=>nav('recovery')}/><button type="button" disabled={!can(tab==='field'?'configure':tab==='aircraft'?'edit_aircraft':'edit_task')} className="primary" onClick={()=>open(tab==='field'?'field':tab==='aircraft'?'aircraft':'task')}><Plus size={17}/>{tab==='field'?t(lang,"p24387616","إضافة حقل"):tab==='aircraft'?t(lang,"p82f7e0ce","إضافة طائرة"):t(lang,"p21164b4c","إضافة مهمة")}</button></div>}</div>{currentSectionTabs.length>1&&tab!=='settings'&&<div className="section-tabs" role="tablist" aria-label={t(lang,"p32b7c2df","تبويبات القسم")}>{currentSectionTabs.map(tKey=>{const Icon=navigationIcons[tKey];return <button type="button" key={tKey} role="tab" aria-selected={tab===tKey} className={'section-tab'+(tab===tKey?' active':'')} onClick={()=>nav(tKey)}>{Icon&&<Icon size={14}/>}{navLabel(lang,tKey)||tKey}{tKey==='task'&&<b>{paging?.counts.tasks??tasks.length}</b>}</button>})}</div>}{session?.authProvider==='local'&&<BackupHealth/>}{error&&<div className="error">{tr(lang,error)} <button type="button" onClick={()=>refresh()}>{t(lang,"p2e47b5f2","إعادة المحاولة")}</button></div>}{loading?<LoadingSkeleton variant={tab==='dashboard'?'dashboard':tab==='aircraft'?'cards':tab==='task'?'tasks':'generic'}/>:error?<div className="empty">{t(lang,"pd43b867b","لا يمكن عرض بيانات الدائرة دون جلسة دخول وعضوية مفعّلة.")}</div>:<ErrorBoundary onReset={()=>refresh()}><>
 {session?.aircraftScope?.mode==='restricted'&&!session?.isOwner&&<div className="notice scope-notice" role="status">{t(lang,'scope.restricted','نطاق وصولك مقيّد: {a}',{a:describeAircraftScope(session.aircraftScope,aircraft.map(a=>({id:a.id,name:a.data?.name,model:a.data?.model})))})}</div>}
 {tab==='dashboard'&&<>{!aircraft.length&&can('edit_aircraft')&&can('edit_task')&&<div className="demo"><span>{t(lang,"pa9dea605","ابدأ ببياناتك، أو استكشف النظام باستخدام مثال افتراضي.")}</span><button type="button" className="secondary" disabled={saving} onClick={demo}>{t(lang,"pb0cf63c1","إنشاء مسودة تدريب")}</button></div>}<section className="stats">{[[t(lang,"pc6ef7103","الطائرات المسجلة"),aircraft.length,'air'],[t(lang,"pbc1656d5","مهام مفتوحة"),paging?.counts.open??0,'blue'],[t(lang,"p8ee5c12c","مستحق / متجاوز"),counts.overdue,'red'],[t(lang,"pd101e4a1","قريب الاستحقاق"),counts.soon,'amber']].map(([l,v,c])=><div className="stat" key={l}><div>{l}<span className={'statdot '+c}/></div><strong>{String(v).padStart(2,'0')}</strong><small>{l===t(lang,"pd101e4a1","قريب الاستحقاق")?t(lang,"p94f95066","30 يومًا / 100 ساعة / 50 دورة"):t(lang,"pe95e990c","حسب البيانات المسجلة")}</small></div>)}</section><ForecastPanel lang={lang} aircraft={aircraft} tasks={tasks} flights={operations.flights||[]}/><ActionInbox session={session} aircraft={aircraft} tasks={tasks} accomplishments={entries} planningItems={planning.items||[]} assignments={assignments} onAction={handleInboxAction}/><section className="overview"><div className="panel fleetpanel"><div className="sectionhead"><h2>{t(lang,"p03e75595","حالة الأسطول")}</h2><button type="button" className="link" onClick={()=>nav('aircraft')}>{t(lang,"pf6d5cf8e","عرض الأسطول")} <ArrowUpLeft size={15}/></button></div>{aircraft.length?aircraft.slice(0,4).map(a=><button type="button" className="fleetrow" key={a.id} onClick={()=>open('aircraft',a)}><span className="planeicon"><Plane size={22}/></span><div><strong className="mono">{a.data.name}</strong><small>{a.data.model}</small></div><div className="meter"><strong>{a.data.hours==null||a.data.hours===''?t(lang,"p217215b7","غير مسجل"):Number(a.data.hours).toLocaleString('en-US')}</strong><small>{t(lang,"p90b9f701","ساعات الطيران FH")}</small></div></button>):<div className="empty"><Plane size={36}/><h3>{t(lang,"p521f57da","ابدأ بإضافة أول طائرة")}</h3><p>{t(lang,"p3816dcd2","سجّل بيانات الطائرة وعداداتها لتخطيط صيانتها.")}</p><button type="button" disabled={!can('edit_aircraft')} className="secondary" onClick={()=>open('aircraft')}>{t(lang,"p82f7e0ce","إضافة طائرة")}</button></div>}</div><div className="darkpanel"><div className="eyebrow">BUILT AROUND YOUR WORKFLOW</div><SlidersHorizontal size={32}/><h2>{t(lang,"paac3e992","نظام يتكيّف")}<br/>{t(lang,"p64c8e3e9","مع طريقة عملك.")}</h2><p>{t(lang,"p98664ef1","أضف حقولًا للطائرات والمهام، وحدد أنواعها وإلزاميتها دون تعديل الكود.")}</p><button type="button" onClick={()=>nav('field')}>{t(lang,"pc8f4f6a7","تهيئة حقول النظام")} <ArrowUpLeft size={17}/></button><div className="darkcount">{t(lang,'label.customFieldsCount','{a} حقول مخصصة',{a:fields.length})}</div></div></section><section className="panel"><div className="sectionhead"><div><h2>{t(lang,"p23892d4c","متابعة استحقاقات الصيانة")}</h2><p>{t(lang,"p3d73fc5e","يُستحق العمل عند بلوغ أي حد مسجل.")}</p></div><button type="button" className="link" onClick={()=>nav('task')}>{t(lang,"pc2c35a51","عرض جميع المهام ↖")}</button></div>{taskTable(tasks.filter(t=>!['closed','withdrawn'].includes(t.data.status)).slice(0,6))}</section></>}
 {tab==='aircraft'&&<AircraftGrid aircraft={aircraft} fields={fields} query={query} onQueryChange={(q:string)=>{setPage(1);setQuery(q)}} onOpen={open}/>}
 {tab==='ad_directives'&&<AirworthinessDirectives permissions={session?.permissions||[]} onChanged={async()=>{await refresh(true)}}/>}
 {tab==='aircraft_certificates'&&<AircraftCertificates permissions={session?.permissions||[]} onChanged={async()=>{await refresh(true)}}/>}
 {tab==='leasing'&&<Leasing permissions={session?.permissions||[]} onChanged={()=>refresh(true)}/>}
 {tab==='repairpools'&&<RepairPools permissions={session?.permissions||[]} onChanged={()=>refresh(true)}/>}
 {tab==='fieldwork'&&<FieldWork permissions={session?.permissions||[]} onChanged={()=>refresh(true)}/>}
 {tab==='fleetplan'&&<FleetPlanning/>}
 {tab==='task'&&<section className="panel"><div className="toolbar"><Search size={17}/><input placeholder={t(lang,"p2770aa53","بحث باسم المهمة أو المرجع…")} value={query} onChange={e=>{setPage(1);setQuery(e.target.value)}}/><select value={filter} onChange={e=>{setPage(1);setFilter(e.target.value)}}><option value="all">{t(lang,"p8029f660","كل الحالات")}</option>{['overdue','soon','ok','closed','withdrawn','unknown'].map((k:any)=><option value={k} key={k}>{stateLabel(lang,k)}</option>)}</select><button type="button" className={onlyMyTasks?'primary':'secondary'} aria-pressed={onlyMyTasks} onClick={()=>setOnlyMyTasks(v=>!v)}>{t(lang,'task.mine','مهامي المعيّنة ({a})',{a:myTasksCount})}</button></div>{(()=>{const bulkAction=computeBulkAction();const showBulkBar=selectedTaskObjects.length>0&&(can('edit_planning')||bulkAction);if(!showBulkBar)return null;return <div className="bulk-bar"><span>{t(lang,'bulk.selected','تم تحديد {a} مهام',{a:selectedTaskObjects.length})}</span>{selectedAircraftIds.length>1&&can('edit_planning')&&<small className="error-text">{t(lang,"p186250bc","اختر مهام لطائرة واحدة فقط لإنشاء حزمة عمل.")}</small>}<div className="bulk-bar-actions">{bulkAction&&<button type="button" className="primary" disabled={saving} onClick={()=>bulkWorkflow(bulkAction.action)}>{bulkAction.label}</button>}{can('edit_planning')&&<button type="button" className="primary" disabled={!canBuildPackageFromSelection} onClick={()=>{const planeId=selectedAircraftIds[0];const ids=selectedTaskObjects.map(t=>t.id);setSelectedTaskIds([]);setDraftPackagePreset({aircraftId:planeId,taskIds:ids});nav('packages')}}><PackagePlus size={16}/> {t(lang,'package.create','إنشاء حزمة عمل ({a})',{a:selectedTaskObjects.length})}</button>}<button type="button" className="secondary" onClick={()=>setSelectedTaskIds([])}>{t(lang,"p41640caf","إلغاء التحديد")}</button></div></div>})()}{taskTable(visibleTasks,true)}<div className="opactions pagination"><button type="button" className="secondary" disabled={page<=1} onClick={()=>setPage(page-1)}>{t(lang,"pf533ebab","السابق")}</button><span>{t(lang,'task.page','صفحة {a} · {b} مهمة مطابقة',{a:page,b:paging?.total??0})}</span><button type="submit" className="secondary" disabled={page*50>=(paging?.total??0)} onClick={()=>setPage(page+1)}>{t(lang,"p2fa61978","التالي")}</button></div></section>}

 {tab==='settings'&&<SettingsHub session={session} section={settingsSection} onSelect={section=>{setSettingsSection(section);setSettingsTopic(null)}}>{settingsSection==='company'&&session?.isOwner&&<CompanySetup onChanged={()=>refresh(true)} onNavigate={nav}/>}{settingsSection==='policy'&&<TaskApprovalPolicy/>}{settingsSection==='catalog'&&<AircraftReferences permissions={session?.permissions||[]} onChanged={()=>refresh(true)}/>} {settingsSection==='ingest'&&<IngestTokens/>}{settingsSection==='field'&&<Configuration fields={fields} onChanged={()=>refresh(true)} initialTopic={settingsTopic}/>} {settingsSection==='recovery'&&session?.isOwner&&<Recovery local={session?.authProvider==='local'} onChanged={()=>refresh(true)}/>} {settingsSection==='team'&&can('manage_members')&&<Team permissions={session?.permissions||[]} local={session?.authProvider==='local'} isOwner={session?.isOwner===true} onChanged={()=>refresh(true)}/>} {settingsSection==='audit'&&<section className="panel"><div className="sectionhead"><h2>{t(lang,"pdc889cb7","آخر 100 عملية")}</h2><span className="badge ok">{t(lang,"p8ce74281","يسجل تلقائيًا")}</span></div>{logs.map(l=><div className="log" key={l.id}><span className="logicon"><Check size={16}/></span><strong>{l.action}</strong><time>{new Date(l.created).toLocaleString('ar-JO',{timeZone:'Asia/Amman'})}</time></div>)}{!logs.length&&<div className="empty">{t(lang,"pbb77cb3c","سيظهر هنا سجل الإضافات والتعديلات.")}</div>}</section>}</SettingsHub>}
 {tab==='technical'&&<Technical data={technical} permissions={session?.permissions||[]} onChanged={()=>refresh(true)} onTask={async id=>{try{const task=await fullTask(id);nav('task');open('task',task)}catch(e:any){setToast(e.message)}}}/>}
 {tab==='documents'&&<Documents permissions={session?.permissions||[]} targets={[...linkedTargets,...aircraft.map(a=>({type:'aircraft',id:a.id,label:a.data.name})),...(selectors.length?selectors:tasks).map(t=>({type:'task',id:t.id,label:t.data.name})),...programs.map(p=>({type:'program',id:p.id,label:p.code+' / '+p.revision})),...entries.map(e=>({type:'execution',id:e.id,label:e.data.reference})),...planning.items.filter((i:any)=>['package','component','movement'].includes(i.kind)).map((i:any)=>({type:i.kind,id:i.id,label:i.code})),...inventoryItems.map(i=>({type:i.kind,id:i.id,label:i.code})),...technical.items.map((i:any)=>({type:i.kind,id:i.id,label:i.data.number||i.data.targetLabel||i.data.reference})),...operations.corrections.map((i:any)=>({type:'correction',id:i.id,label:i.data.reference}))]} onChanged={()=>refresh(true)}/>}
 {tab==='inventory'&&<Inventory permissions={session?.permissions||[]} targets={[...(selectors.length?selectors:tasks).map(t=>({type:'task',id:t.id,label:t.data.name})),...planning.items.filter((i:any)=>i.kind==='package').map((i:any)=>({type:i.kind,id:i.id,label:i.code}))]} onChanged={()=>refresh(true)}/>}
 {tab==='imports'&&can('import_data')&&<Imports fields={fields} onChanged={()=>refresh(true)}/>}
 {tab==='insights'&&<Insights/>}
 {tab==='reliability'&&<Reliability permissions={session?.permissions||[]} onChanged={()=>refresh(true)} aircraft={aircraft} configure={can('configure')}/>}
 {tab==='notifications'&&<Notifications role={session?.role}/>}
 {tab==='services'&&session?.isOwner&&session?.authProvider==='local'&&<Services/>}
 {['forecast','packages','resources','components'].includes(tab)&&<Planning key={tab} mode={tab} planning={planning} records={[...selectors.filter(r=>!rows.some(x=>x.id===r.id)),...rows]} permissions={session?.permissions||[]} assignments={assignments} initialPackageDraft={draftPackagePreset} onClearPackageDraft={()=>setDraftPackagePreset(null)} onAssignPackage={pkg=>setAssignmentTarget({targetType:'package',targetId:pkg.id,targetTitle:`${pkg.code} — ${pkg.data.name}`,existing:findAssignment('package',pkg.id)})} onChanged={()=>refresh(true)}/>}
 {(tab==='usage'||tab==='corrections')&&<Operations key={tab} mode={tab} aircraft={aircraft} flights={operations.flights} corrections={operations.corrections} entries={entries} records={[...selectors.filter(r=>!rows.some(x=>x.id===r.id)),...rows]} permissions={session?.permissions||[]} onChanged={()=>refresh(true)} planningItems={planning.items||[]} focusFlightId={flightFocus} onFocusConsumed={()=>setFlightFocus(null)}/>}
 {session?.writeMode&&session.writeMode!=='open'&&<div className="notice" role="status">{t(lang,"p2cba072e","الكتابة متوقفة للصيانة. يمكن عرض البيانات ومراجعة نتائج الاستعادة.")}</div>}
 {tab==='powerunits'&&<PowerUnits permissions={session?.permissions||[]} onChanged={()=>refresh(true)}/>}
 {tab==='defects'&&<Defects permissions={session?.permissions||[]} onChanged={()=>refresh(true)}/>}
{tab==='etl'&&<ElectronicTechnicalLog permissions={session?.permissions||[]} onChanged={()=>refresh(true)}/>}
{tab==='return_package'&&<ReturnToLessorPackage permissions={session?.permissions||[]}/>}
{tab==='webhooks'&&<Webhooks permissions={session?.permissions||[]}/>}

 {tab==='acceptance'&&<Acceptance permissions={session?.permissions||[]}/>}
 {tab==='execution'&&<ExecutionList entries={entries} tasks={tasks} aircraft={aircraft} onShowExecution={showExecution}/>}
 {tab==='program'&&<Programs revisions={programs} aircraft={aircraft} permissions={session?.permissions||[]} onChanged={loadPrograms}/>}


 </></ErrorBoundary>}<div className="sessionline">{session?.workspace} <span dir="ltr">{session?.email}</span></div><footer>AeroPlan <span>{t(lang,'footer.note','مساحة تخطيط الصيانة • الإصدار {a}',{a:currentRelease})}</span></footer></div></main>{searchOpen&&<GlobalSearch open={searchOpen} onClose={()=>setSearchOpen(false)} aircraft={aircraft} tasks={tasks} flights={operations.flights||[]} programs={programs} planningItems={planning.items||[]} navigationItems={navigationItems} settingsItems={settingsItems(lang)} onSelect={handleSearchSelect}/>}{assignmentTarget&&<AssignmentModal targetType={assignmentTarget.targetType} targetId={assignmentTarget.targetId} targetTitle={assignmentTarget.targetTitle} existingAssignment={assignmentTarget.existing} onSaved={()=>refresh(true)} onClose={()=>setAssignmentTarget(null)}/>}{approvalDialog&&<TaskApprovalDialog key={approvalDialog.id} id={approvalDialog.id} initialAction={approvalDialog.action} session={session} accomplishment={entries.find((e:any)=>e.task_id===approvalDialog.id)||null} onChanged={refresh} onClose={()=>setApprovalDialog(null)}/>} {executionId&&rows.find(r=>r.id===executionId)&&<Execution key={executionId} task={rows.find(r=>r.id===executionId)} aircraft={aircraft.find(a=>a.id===rows.find(r=>r.id===executionId)?.data.aircraftId)} records={rows} entries={entries} programs={programs} permissions={session?.permissions||[]} session={session} onChanged={refresh} onClose={()=>setExecutionId(null)} onSelect={showExecution} onAircraft={()=>{const t=rows.find(r=>r.id===executionId);const a=aircraft.find(a=>a.id===t?.data.aircraftId);setExecutionId(null);if(a)open('aircraft',a)}}/>}{toast&&<div className="toast" role="status">{tr(lang,toast)}<button type="button" onClick={()=>setToast('')}><X size={16}/></button></div>}{modal&&<div className="overlay"><section className="modal" role="dialog" aria-modal="true" tabIndex={-1} ref={modalRef} onKeyDown={modalKey} aria-label={t(lang,"p0205c866","نموذج البيانات")}><div className="sectionhead"><h2>{modal.id?t(lang,"pb4f76c3a","تعديل"):t(lang,"p5e3a3fdf","إضافة")} {modal.kind==='aircraft'?t(lang,"p84c27962","طائرة"):modal.kind==='task'?t(lang,"pcfa25853","مهمة صيانة"):t(lang,"p62287859","حقل مخصص")}</h2><button type="button" className="iconbutton" onClick={()=>setModal(null)} aria-label={t(lang,"p5bf826c5","إغلاق")}><X/></button></div><form onSubmit={save} onInvalidCapture={invalidAircraftForm}><fieldset className="formfieldset" disabled={!!form.schedule||!can(modal.kind==='field'?'configure':modal.kind==='aircraft'?'edit_aircraft':'edit_task')}>{modal.kind==='task'&&form.schedule&&<div className="notice" role="status">{t(lang,"p05b3e3df","هذه مهمة آلية محفوظة. استخدم «الاستحقاق والتنفيذ»؛ الحدود لا تقبل التعديل المباشر.")}</div>}{modal.kind==='task'&&<TaskFormWizard form={form} setForm={setForm} modal={modal} aircraft={aircraft} programs={programs} fields={fields} layoutOrder={layoutOrder('task')} can={can} readOnlyName={!!form.programRevisionId&&['name','reference'].includes('name')} readOnlyCounters={false} saving={saving} formError={formError}/>}{modal.kind!=='task'&&<div className={modal.kind==='aircraft'?'formgrid aircraft-form-body':'formgrid'}>{modal.kind==='field'?<>{input('label',t(lang,"pfe616622","اسم الحقل"),'text',true)}<label>{t(lang,"p77f730a8","النموذج")}<select value={form.entity} onChange={e=>setForm({...form,entity:e.target.value})}><option value="aircraft">{t(lang,"p94045793","الطائرات")}</option><option value="task">{t(lang,"p385634c1","المهام")}</option></select></label><label>{t(lang,"p30c9625c","نوع الحقل")}<select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}><option value="text">{t(lang,"p4ddc2135","نص")}</option><option value="number">{t(lang,"p23c6902b","رقم")}</option><option value="date">{t(lang,"p6d5892d9","تاريخ")}</option><option value="select">{t(lang,"p2337ba77","قائمة خيارات")}</option><option value="boolean">{t(lang,"p4c5ba75f","نعم / لا")}</option></select></label><label className="check"><input type="checkbox" checked={form.required} onChange={e=>setForm({...form,required:e.target.checked})}/> {t(lang,"p016aba7f","حقل إلزامي")}</label>{form.type==='select'&&input('options',t(lang,"pd66c3ea2","الخيارات، افصل بينها بفاصلة إنجليزية"),'text',true)}</>:<>{modal.kind==='aircraft'?<AircraftFields data={form} onChange={setForm} previous={rows.find(r=>r.id===modal.id)?.data} id={modal.id} readOnlyCounters={!!form.usageOpening||aircraftLocks.counters.includes(modal.id)} baselineLocked={aircraftLocks.baseline.includes(modal.id)} order={layoutOrder('aircraft')} onSaveDraft={saveDraftForUpload}/>:null}</>}</div>}</fieldset><div className="modalfoot">{modal.kind==='aircraft'&&formError&&<div className="aircraft-save-error" role="alert" aria-label={t(lang,"pcb5f7762","نتيجة حفظ الطائرة")}><strong>{t(lang,"p0b635289","تعذّر حفظ الطائرة")}</strong><p>{tr(lang,formError)}</p></div>}{/* 0.41.0 — when aircraft profile is verified, hide "save draft" and "activate planning"
buttons (both are meaningless: no draft to save, already activated). Show a single
"save fleet status" button that saves only fleetStatus (the only editable field
after verification). For drafts and non-aircraft modals, keep the original buttons. */}{modal.kind==='aircraft'&&form.profileStatus==='verified'?
  <button type="submit" className="primary" disabled={saving||!can('edit_aircraft')}>{saving?t(lang,"p97f917e1","جارٍ الحفظ…"):t(lang,"pd712b963","حفظ حالة الأسطول")}</button>
:<>
  {modal.kind!=='task'&&<button type="submit" className="primary" disabled={saving||!!form.schedule||!can(modal.kind==='field'?'configure':modal.kind==='aircraft'?'edit_aircraft':'edit_task')}>{saving?t(lang,"p97f917e1","جارٍ الحفظ…"):modal.kind==='aircraft'?t(lang,"p7fb21809","حفظ المسودة / التغييرات"):t(lang,"p15e3b1e5","حفظ البيانات")}</button>}
  {modal.kind==='aircraft'&&<button type="submit" value="activateAircraft" className="primary" disabled={saving||!can('edit_aircraft')}>{t(lang,"pb7bf265f","التحقق من البيانات وتفعيل التخطيط")}</button>}
</>}<button type="button" className="secondary" onClick={()=>setModal(null)}>{t(lang,"pe776b020","إلغاء")}</button></div>{/* Aircraft no longer uses category attachments: the opening-balance evidence section in the aircraft card is the only supporting-document mechanism there. Category attachments stay available for tasks. */}{modal.id&&modal.kind==='task'&&<div style={{padding:'0 16px 16px'}}><AttachmentCategoriesField modelKey={modal.kind} recordId={modal.id} value={form.attachments||[]} onChange={(next:any[])=>setForm({...form,attachments:next})}/></div>}</form></section></div>}</div></ApprovalAccessProvider></AircraftCatalogProvider>
}
