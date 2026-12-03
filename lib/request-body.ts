export async function boundedJson(request:Request,maxBytes:number):Promise<unknown>{
 if(Number(request.headers.get('content-length')||0)>maxBytes)throw Error('body_too_large');
 if(!request.body)throw Error('empty_body');
 const reader=request.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes){await reader.cancel();throw Error('body_too_large');}chunks.push(value);}
 const body=new Uint8Array(size);let offset=0;for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.length;}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(body));
}
