'use strict';
// Same input contract in the local service and browser file reader.
(function expose(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.SnowEditorObservations=factory();
})(globalThis,function(){
  const layouts=Object.freeze({xs:'XS','xs-bambahus':'XS',p40:'P40'});
  const plain=x=>x!==null && typeof x==='object' && !Array.isArray(x);
  const label=(x,max)=>typeof x==='string' && x.length>0 && x.length<=max && !/[\u0000-\u001f\u007f]/.test(x);
  function checked(frame,expectedProfile){
    if(!plain(frame)||frame.schema!=='snow.public-editor-observations/1'||!['XS','P40'].includes(frame.profile)||
        (expectedProfile && expectedProfile!==frame.profile)||!Number.isFinite(frame.atSeconds)||frame.atSeconds<0||
        !Array.isArray(frame.parts)||frame.parts.length<1||frame.parts.length>1024)throw Error('Invalid editor observation frame');
    const seen=new Set(),parts=[];
    for(const part of frame.parts){
      if(!plain(part)||!label(part.id,80)||seen.has(part.id)||!label(part.kind,80)||!label(part.tag,128)||
          !plain(part.readings)||Object.keys(part.readings).length>1024)throw Error('Invalid or duplicate editor part');
      seen.add(part.id);
      for(const [key,value] of Object.entries(part.readings)){
        if(!label(key,200)||['__proto__','prototype','constructor'].includes(key) ||
            !(value===null || typeof value==='boolean'||Number.isFinite(value)||label(value,200)||value===''))throw Error('Invalid editor reading');
      }
      parts.push({id:part.id,kind:part.kind,tag:part.tag,readings:part.readings});
    }
    return {schema:frame.schema,profile:frame.profile,atSeconds:frame.atSeconds,parts};
  }
  return {checked,layouts};
});
