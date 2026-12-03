import './globals.css';
import ArabicValidationMessages from './components/ArabicValidationMessages';
import { LanguageProvider } from './components/LanguageProvider';
import PwaRegister from './components/PwaRegister';
export const metadata={title:'AeroPlan | تخطيط الصيانة · Maintenance Planning',description:'مساحة عمل لتخطيط صيانة الطائرات — Aircraft maintenance planning workspace',manifest:'/manifest.webmanifest'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="ar" dir="rtl" suppressHydrationWarning><body><script dangerouslySetInnerHTML={{__html:"try{var l=localStorage.getItem('aeroplan.lang');if(l==='en'){document.documentElement.lang='en';document.documentElement.dir='ltr';}}catch(e){}"}}/><LanguageProvider><ArabicValidationMessages/>{children}</LanguageProvider><PwaRegister/></body></html>}
