let currentEpoch='initial';
export function setDataEpoch(epoch:string){currentEpoch=epoch}
export function apiFetch(input:RequestInfo|URL,init?:RequestInit){const headers=new Headers(init?.headers);if(init?.method&&!['GET','HEAD'].includes(init.method.toUpperCase()))headers.set('X-AeroPlan-Epoch',currentEpoch);try{const saved=window.localStorage.getItem('aeroplan.lang');if(saved==='ar'||saved==='en')headers.set('X-AeroPlan-Lang',saved)}catch{};return fetch(input,{...init,headers})}
