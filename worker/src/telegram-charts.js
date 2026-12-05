const WIDTH = 1000;
const HEIGHT = 560;
const FONT = {
  "0":["111","101","101","101","111"],"1":["010","110","010","010","111"],
  "2":["111","001","111","100","111"],"3":["111","001","111","001","111"],
  "4":["101","101","111","001","001"],"5":["111","100","111","001","111"],
  "6":["111","100","111","101","111"],"7":["111","001","010","010","010"],
  "8":["111","101","111","101","111"],"9":["111","101","111","001","111"],
  "-":["000","000","111","000","000"],".":["000","000","000","000","010"],
  "/":["001","001","010","100","100"]," ":["000","000","000","000","000"]
};
function canvas() {
  const data = new Uint8Array(WIDTH * HEIGHT * 4);
  for (let i=0;i<data.length;i+=4) { data[i]=250; data[i+1]=251; data[i+2]=253; data[i+3]=255; }
  return data;
}
function pixel(data,x,y,color) {
  if(x<0||y<0||x>=WIDTH||y>=HEIGHT)return;
  const i=(Math.floor(y)*WIDTH+Math.floor(x))*4;
  data[i]=color[0];data[i+1]=color[1];data[i+2]=color[2];data[i+3]=255;
}
function rect(data,x,y,w,h,color) {
  const x0=Math.max(0,Math.floor(x)),y0=Math.max(0,Math.floor(y));
  const x1=Math.min(WIDTH,Math.ceil(x+w)),y1=Math.min(HEIGHT,Math.ceil(y+h));
  for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++)pixel(data,xx,yy,color);
}
function line(data,x0,y0,x1,y1,color,thickness=2) {
  let dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1,err=dx+dy;
  while(true){rect(data,x0-thickness/2,y0-thickness/2,thickness,thickness,color);if(x0===x1&&y0===y1)break;const e2=2*err;if(e2>=dy){err+=dy;x0+=sx;}if(e2<=dx){err+=dx;y0+=sy;}}
}
function text(data,value,x,y,scale=3,color=[75,88,105]) {
  let cursor=x;
  for(const ch of String(value)){
    const glyph=FONT[ch]||FONT[" "];
    for(let row=0;row<glyph.length;row++)for(let col=0;col<glyph[row].length;col++)if(glyph[row][col]==="1")rect(data,cursor+col*scale,y+row*scale,scale,scale,color);
    cursor+=4*scale;
  }
}
function crc32(bytes) {
  let crc=0xffffffff;
  for(const byte of bytes){crc^=byte;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  return (crc^0xffffffff)>>>0;
}
function u32(value){return new Uint8Array([(value>>>24)&255,(value>>>16)&255,(value>>>8)&255,value&255]);}
function join(parts) {
  const size=parts.reduce((n,p)=>n+p.length,0),out=new Uint8Array(size);let offset=0;
  for(const part of parts){out.set(part,offset);offset+=part.length;}return out;
}
function chunk(type,data) {
  const name=new TextEncoder().encode(type),body=join([name,data]);
  return join([u32(data.length),body,u32(crc32(body))]);
}
async function encodePng(data) {
  const raw=new Uint8Array((WIDTH*4+1)*HEIGHT);
  for(let y=0;y<HEIGHT;y++){const start=y*(WIDTH*4+1);raw[start]=0;raw.set(data.subarray(y*WIDTH*4,(y+1)*WIDTH*4),start+1);}
  const compressed=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
  const header=new Uint8Array(13);header.set(u32(WIDTH),0);header.set(u32(HEIGHT),4);header[8]=8;header[9]=6;
  return join([new Uint8Array([137,80,78,71,13,10,26,10]),chunk("IHDR",header),chunk("IDAT",compressed),chunk("IEND",new Uint8Array())]);
}
export async function renderDailyChart(rows=[]) {
  const data=canvas(),left=100,right=950,top=65,bottom=455,plotH=bottom-top;
  const values=rows.map(r=>Math.max(0,Number(r.requests)||0)),max=Math.max(1,...values);
  const grid=[0,0.25,0.5,0.75,1];
  for(const f of grid){const y=bottom-f*plotH;line(data,left,y,right,y,[226,231,237],1);text(data,String(Math.round(max*f)),25,y-7,3,[100,112,128]);}
  line(data,left,top,left,bottom,[155,166,180],2);line(data,left,bottom,right,bottom,[155,166,180],2);
  if(values.length){
    const step=(right-left)/values.length,bar=Math.max(5,Math.min(24,step*0.62));
    values.forEach((value,i)=>{
      const h=value/max*(plotH-8),x=left+i*step+(step-bar)/2;
      rect(data,x,bottom-h,bar,h,[37,99,235]);
      if(values.length<=15 || i%Math.ceil(values.length/15)===0){
        const date=String(rows[i].stat_date||"").slice(5).replace("-","/");
        text(data,date,x-8,bottom+20,2,[70,83,100]);
      }
    });
  } else text(data,"NO DATA",440,250,5,[125,135,148]);
  text(data,"DAILY AUDIO REQUESTS",100,22,5,[30,45,65]);
  return encodePng(data);
}
export async function renderRankChart(rows=[],label="TOP ITEMS") {
  const data=canvas(),left=270,right=930,top=85,rowH=42;
  const values=rows.map(r=>Math.max(0,Number(r.requests)||0)),max=Math.max(1,...values);
  text(data,label,70,25,5,[30,45,65]);
  for(let i=0;i<Math.max(1,rows.length);i++){
    const y=top+i*rowH;
    if(i>=rows.length){text(data,"NO DATA",left,y+5,4,[125,135,148]);break;}
    text(data,String(i+1).padStart(2,"0"),75,y+5,4,[75,88,105]);
    rect(data,left,y,right-left,22,[231,236,242]);
    rect(data,left,y,Math.max(2,(right-left)*values[i]/max),22,[37,99,235]);
    text(data,String(values[i]),right+15,y+6,3,[55,68,85]);
  }
  return encodePng(data);
}
