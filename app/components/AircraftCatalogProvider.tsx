'use client';
import {useLanguage} from './LanguageProvider';
import { t, currentLang } from '../../lib/i18n';
import {createContext,useContext,useEffect,useMemo,useSyncExternalStore,type ReactNode} from 'react';
import {createAircraftCatalogStore,connectAircraftCatalogSync,type AircraftCatalogStore} from '../aircraft-catalog-store';
const CatalogContext=createContext<AircraftCatalogStore|null>(null);
export function AircraftCatalogProvider({identity,epoch,children}:{identity:string;epoch:string;children:ReactNode}){
 const {lang}=useLanguage();
 const store=useMemo(()=>createAircraftCatalogStore(undefined,!!identity),[identity,epoch]);
 useEffect(()=>{if(!identity)return;const disconnect=connectAircraftCatalogSync(store);return()=>{disconnect();store.cancel()}},[identity,store]);
 return <CatalogContext.Provider value={store}>{children}</CatalogContext.Provider>;
}
export function useAircraftCatalog(){const lang=currentLang();const store=useContext(CatalogContext);if(!store)throw Error(t(lang,"pd3a5ddfe","يجب عرض قوائم الطائرات داخل مزود البيانات المشترك"));const snapshot=useSyncExternalStore(store.subscribe,store.getSnapshot,store.getSnapshot);return {...snapshot,refresh:store.refresh,save:store.save}}
