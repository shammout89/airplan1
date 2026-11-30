import assert from 'node:assert/strict';import {build} from 'esbuild';import {mkdir} from 'node:fs/promises';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
// 0.60.1 — «المطارات» و«الجهات المصدرة للتوجيهات» انتقلت من صالة الإعدادات إلى تبويبَي «تهيئة النظام».
await mkdir('.sites-runtime',{recursive:true});await build({stdin:{contents:"export {default as SettingsHub} from './app/components/SettingsHub';export {default as Configuration} from './app/components/Configuration';export {permittedSettings} from './lib/settings-navigation';export {buildNavUrl,parseNavUrl} from './lib/nav-url';",loader:'ts',resolveDir:process.cwd()},outfile:'.sites-runtime/settings-reference-tabs.mjs',bundle:true,platform:'node',format:'esm',external:['react','react-dom'],jsx:'automatic',banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"}});
const {SettingsHub,Configuration,permittedSettings,buildNavUrl,parseNavUrl}=await import('../.sites-runtime/settings-reference-tabs.mjs');let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++},has=(s,t)=>{assert(s.includes(t),t);checks++},not=(s,t)=>{assert(!s.includes(t),t);checks++};
const owner={isOwner:true,authProvider:'local',permissions:['configure','manage_members','audit','manage_aircraft_manufacturers','manage_aircraft_families','manage_aircraft_variants','manage_aircraft_countries','manage_aircraft_authorities']};
eq(permittedSettings(owner).map(s=>s.id),['company','policy','catalog','ingest','field','team','audit','recovery'],'the two reference lists are no longer standalone sections');
eq(permittedSettings({permissions:['read']}),[],'viewer still has no settings');
const hub=renderToStaticMarkup(React.createElement(SettingsHub,{session:owner,section:null,onSelect(){}}));
eq((hub.match(/class="settings-card"/g)||[]).length,8,'eight hub cards instead of ten');
has(hub,'تهيئة النظام');
not(hub,'>المطارات</strong>');
not(hub,'>الجهات المصدرة للتوجيهات</strong>');
const fieldsTab=renderToStaticMarkup(React.createElement(Configuration,{fields:[],onChanged:async()=>{},initialTopic:null}));
for(const label of ['مصمم الحقول','الجهات المؤجرة','المطارات','الجهات المصدرة للتوجيهات','التكاملات'])has(fieldsTab,label);
not(fieldsTab,'إضافة مطار');
not(fieldsTab,'إضافة جهة');
const airportsTab=renderToStaticMarkup(React.createElement(Configuration,{fields:[],onChanged:async()=>{},initialTopic:'airports'}));
has(airportsTab,'إضافة مطار');has(airportsTab,'>المطارات</h3>');not(airportsTab,'الحقول المعرّفة');not(airportsTab,'إضافة جهة');
const authoritiesTab=renderToStaticMarkup(React.createElement(Configuration,{fields:[],onChanged:async()=>{},initialTopic:'directive_authorities'}));
has(authoritiesTab,'إضافة جهة');has(authoritiesTab,'>الجهات المصدرة للتوجيهات</h3>');not(authoritiesTab,'الحقول المعرّفة');not(authoritiesTab,'إضافة مطار');
// Deep link and legacy bookmark compatibility.
eq(buildNavUrl({section:'settings',tab:'settings',settingsSection:'field',settingsTopic:'airports'}),'?section=settings&settings=field&topic=airports');
eq(parseNavUrl('https://app.local/?settings=field&topic=airports'),{section:'settings',tab:'settings',settingsSection:'field',settingsTopic:'airports'});
eq(parseNavUrl('https://app.local/?settings=airports'),{section:'settings',tab:'settings',settingsSection:'field',settingsTopic:'airports'});
eq(parseNavUrl('https://app.local/?settings=directive_authorities'),{section:'settings',tab:'settings',settingsSection:'field',settingsTopic:'directive_authorities'});
eq(parseNavUrl('https://app.local/?settings=policy'),{section:'settings',tab:'settings',settingsSection:'policy',settingsTopic:null});
eq(parseNavUrl('https://app.local/?section=settings&settings=field'),{section:'settings',tab:'settings',settingsSection:'field',settingsTopic:null});
eq(parseNavUrl('https://app.local/'),{section:'dashboard',tab:'dashboard',settingsSection:null,settingsTopic:null});
console.log(`${checks} settings reference-tab checks passed: eight hub cards, both lists reachable as tabs inside System Setup, deep links and legacy ?settings= bookmarks resolve to the same topic. Static SSR/state checks; no browser-interaction claim.`);
