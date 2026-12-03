'use client';
import {useLanguage} from './LanguageProvider';
import {t,tr} from '../../lib/i18n';
import {Component,ReactNode} from 'react';

/**
 * ErrorBoundary: catches render errors in its subtree and shows a recoverable
 * fallback instead of a full-page white screen. The user can retry, which
 * remounts the subtree. Errors are logged to the console for debugging.
 *
 * Place one at the app root (wrapping the main content) and optionally
 * around heavy subsystems (Planning, Execution) to isolate failures.
 */
interface Props{children:ReactNode;fallback?:ReactNode;onReset?:()=>void}
interface State{hasError:boolean;message:string}

export default class ErrorBoundary extends Component<Props,State>{
 constructor(props:Props){super(props);this.state={hasError:false,message:''}}
 static getDerivedStateFromError(error:Error):State{return{hasError:true,message:error.message}}
 componentDidCatch(error:Error,info:any){console.error('ErrorBoundary caught:',error,info)}
 reset=()=>{this.setState({hasError:false,message:''});this.props.onReset?.()}
 render(){
  const lang=(typeof document!=='undefined'&&document.documentElement.lang==='en')?'en':'ar';
  if(this.state.hasError){
   if(this.props.fallback)return this.props.fallback;
   return <div className="error-boundary" role="alert">
    <h2>{t(lang,"p9a42bd22","حدث خطأ غير متوقع")}</h2>
    <p>{tr(lang,this.state.message)}</p>
    <div className="error-boundary-actions">
     <button type="button" className="primary" onClick={this.reset}>{t(lang,"p2e47b5f2","إعادة المحاولة")}</button>
     <button type="button" className="secondary" onClick={()=>window.location.reload()}>{t(lang,"p3197cd37","إعادة تحميل الصفحة")}</button>
    </div>
   </div>;
  }
  return this.props.children;
 }
}
