'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {useState} from 'react';
import FieldReport from './FieldReport';
import DamageMap from './DamageMap';

export default function FieldWork({permissions, onChanged}: {permissions: string[]; onChanged?: () => Promise<void>}) {
  const [prefill, setPrefill] = useState<any>(null);
  return <div className="fieldworksection">
    <FieldReport permissions={permissions} onChanged={onChanged} onConvert={(report) => {
      setPrefill(report);
      setTimeout(() => document.getElementById('damage-map')?.scrollIntoView({behavior: 'smooth', block: 'start'}), 60);
    }}/>
    <div id="damage-map">
      <DamageMap permissions={permissions} onChanged={onChanged} prefill={prefill} onPrefillUsed={() => setPrefill(null)}/>
    </div>
  </div>;
}
