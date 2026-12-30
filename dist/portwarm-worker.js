'use strict';
// Same local artwork builder as the normal CPU path. The page transfers a
// clone of its decoded image and keeps ownership of the original asset.
function buf(w,h,draw){
 const canvas=new OffscreenCanvas(w,h);
 draw(canvas.getContext('2d',{willReadFrequently:true}),w,h);
 return canvas
}
importScripts('chess.js');
self.onmessage=event=>{
 const {id,bitmap,teacher}=event.data;
 try{
  if(event.data.kind==='promise'){
   importScripts('promise.js');
   const asset=PromiseScene.paint.preview.prepare(bitmap),transfer=[];
   for(const m of Object.values(asset.layers))transfer.push(m.data.buffer,m.pts.buffer,m.faces.buffer);
   self.postMessage(asset,transfer);
   return
  }
  const asset=Chess.paint.preview.prepare(bitmap,id,teacher);
  const transfer=[asset.source,...asset.tiles,asset.body.buffer,asset.sleeves.buffer,asset.grip.buffer];
  for(const m of [asset.shape,asset.fore,asset.hold])transfer.push(m.faces.buffer,m.pts.buffer);
  self.postMessage(asset,transfer)
 }finally{
  bitmap.close();teacher?.close();
  self.close()
 }
};
