'use client';
import {useEffect} from 'react';
import {mountSessionSync} from '../../selfhost/session-sync.mjs';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';

export default function LocalSessionControls(){
  const {lang}=useLanguage();
  useEffect(()=>mountSessionSync(),[]);
  return <div className="local-session-controls">
    <a href="/auth/account">{lang==='en'?'My account':t(lang,"p99f3e163","حسابي")}</a>
    <form method="post" action="/auth/logout" data-auth-action="logout">
      <button type="submit">{lang==='en'?'Sign out':t(lang,"p8710d64f","تسجيل الخروج")}</button>
    </form>
  </div>;
}
