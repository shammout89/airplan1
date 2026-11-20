// Recommendation 5.3: Zustand global store for shared navigation and session state.
// This eliminates prop drilling for the most commonly accessed values (session, tab,
// section, settingsSection) and lets child components access them directly via hooks.
//
// Data state (rows, entries, programs, planning, etc.) remains in page.tsx useState
// for now because it's deeply interconnected with the refresh() pipeline. A full
// migration to the store would require refactoring refresh() itself — that's a
// follow-up step that becomes safer once child components adopt the store.

import {create} from 'zustand';
import type {Session} from './types';

interface NavSessionState {
 session:Session|null;
 tab:string;
 section:string;
 settingsSection:string|null;
 query:string;
 filter:string;
 onlyMyTasks:boolean;
 setSession:(s:Session|null)=>void;
 setTab:(t:string)=>void;
 setSection:(s:string)=>void;
 setSettingsSection:(s:string|null)=>void;
 setQuery:(q:string)=>void;
 setFilter:(f:string)=>void;
 setOnlyMyTasks:(v:boolean)=>void;
 resetNavFilters:()=>void;
}

export const useNavStore=create<NavSessionState>((set)=>({
 session:null,
 tab:'dashboard',
 section:'dashboard',
 settingsSection:null,
 query:'',
 filter:'all',
 onlyMyTasks:false,
 setSession:(s)=>set({session:s}),
 setTab:(t)=>set({tab:t}),
 setSection:(s)=>set({section:s}),
 setSettingsSection:(s)=>set({settingsSection:s}),
 setQuery:(q)=>set({query:q}),
 setFilter:(f)=>set({filter:f}),
 setOnlyMyTasks:(v)=>set({onlyMyTasks:v}),
 resetNavFilters:()=>set({query:'',filter:'all',onlyMyTasks:false,settingsSection:null}),
}));

// Convenience selectors for components that need just one value.
export const useSession=()=>useNavStore(s=>s.session);
export const useTab=()=>useNavStore(s=>s.tab);
export const useSection=()=>useNavStore(s=>s.section);
