import './globals.css';
import ArabicValidationMessages from './components/ArabicValidationMessages';
export const metadata={title:'AeroPlan | تخطيط الصيانة',description:'مساحة عمل لتخطيط صيانة الطائرات'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="ar" dir="rtl"><body><ArabicValidationMessages/>{children}</body></html>}
