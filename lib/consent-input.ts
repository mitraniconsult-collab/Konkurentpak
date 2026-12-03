export const consentVersion=2;
export function consentInput(input:unknown){
 if(!input||typeof input!=="object"||Array.isArray(input))return null;
 const data=input as Record<string,unknown>;
 if(typeof data.consentId!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(data.consentId)||data.version!==consentVersion||[data.analytics,data.marketing,data.chat].some(v=>typeof v!=="boolean"))return null;
 return {consentId:data.consentId,version:consentVersion,analytics:data.analytics as boolean,marketing:data.marketing as boolean,chat:data.chat as boolean};
}
