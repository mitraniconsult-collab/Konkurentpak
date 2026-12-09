export const engagementConsentVersion=3;
export const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
export function chatInput(input:unknown){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const data=input as Record<string,unknown>;
 if(!uuid(data.clientId)||typeof data.message!=='string'||!data.message.trim()||data.message.length>2000)return null;
 return {clientId:data.clientId,body:data.message.trim()};
}
// Public pages only. The buyer's order page is never recorded: its address is the private link to the order.
export function analyticsPath(path:unknown):path is string{
 return typeof path==='string'&&(path==='/'||/^\/(bg|en)(\/(products(\/[a-z0-9][a-z0-9-]{0,119})?|pages\/(about|contact|privacy|cookies|terms|delivery)|cart))?$/.test(path));
}
// The shop steps: add to cart, start the order form, order placed. Each is one event, with nothing typed in it.
export const analyticsTypes=['pageview','click','quote_open','quote_sent','chat_open','add_to_cart','checkout_start','order_placed'];
export function analyticsInput(input:unknown){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const data=input as Record<string,unknown>;
 if(!uuid(data.sessionId)||!uuid(data.consentId)||data.version!==engagementConsentVersion||!analyticsPath(data.path)||!analyticsTypes.includes(String(data.type))||!['bg','en'].includes(String(data.locale)))return null;
 const cell=(value:unknown)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=9;
 if(data.type==='click'&&(!cell(data.x)||!cell(data.y)))return null;
 return {consentId:data.consentId,event:{sessionId:data.sessionId,path:data.path,type:data.type as string,locale:data.locale as string,x:data.type==='click'?data.x as number:null,y:data.type==='click'?data.y as number:null}};
}
