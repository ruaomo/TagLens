// A bank of learned 5x5 filters. One prediction per sub-pixel phase,
// conditioned on the orientation, coherence and energy of local edges.
// See scripts/train-scale.mjs for the paired high/low resolution regression.
export const directions=12, classes=directions*3*4, taps=25;
export function bucket(y){
  let a=0,b=0,c=0;
  for(let i=6;i<=16;i+=5)for(let j=i;j<i+3;j++){
    const dx=y[j+1]-y[j-1],dy=y[j+5]-y[j-5],w=j===12?3:1;
    a+=w*dx*dx;b+=w*dy*dy;c+=w*dx*dy;
  }
  const energy=a+b;
  const anisotropy=(a-b)*(a-b)+4*c*c;
  const level=energy<1500?0:energy<18000?1:energy<135000?2:3;
  const coherence=anisotropy<.23*energy*energy?0:anisotropy<.74*energy*energy?1:2;
  const angle=Math.round(Math.atan2(2*c,a-b)*directions/(2*Math.PI));
  return ((level*3+coherence)*directions+(angle+directions)%directions);
}
const clamp=(v,max)=>v<0?0:v>max?max:v;
export function doubleImage(data,width,height,model,progress=()=>{}){
  if(data.length!==4*width*height||model.length!==classes*4*taps)throw Error('不完整的图像或超分参数');
  const dst=new Uint8ClampedArray(data.length*4);
  const patch=new Float32Array(25),values=new Float32Array(100);
  const pitch=width*8,ox=new Int32Array(width*5),oy=new Int32Array(5);
  for(let x=0;x<width;x++)for(let j=0;j<5;j++)ox[x*5+j]=4*clamp(x+j-2,width-1);
  for(let y=0;y<height;y++){
    if(y%24===0)progress(y/height);
    for(let j=0;j<5;j++)oy[j]=4*width*clamp(y+j-2,height-1);
    for(let x=0;x<width;x++){
      let k=0,transparent=false;
      for(let row=0;row<5;row++){
        for(let col=0;col<5;col++,k++){
          const p=oy[row]+ox[x*5+col],alpha=data[p+3],scale=alpha/255;
          // Premultiply so hidden color doesn't contaminate transparent edges.
          if(alpha!==255)transparent=true;
          const r=values[k]=data[p]*scale,g=values[k+25]=data[p+1]*scale,b=values[k+50]=data[p+2]*scale;
          values[k+75]=alpha;
          patch[k]=(.299*r+.587*g+.114*b);
        }
      }
      const base=bucket(patch)*100,start=y*2*pitch+x*8;
      for(let channel=transparent?3:2;channel>=0;channel--){
        const i=channel*25;
        let low=255,high=0;
        for(let v=i+6;v<=i+16;v+=5){
          low=Math.min(low,values[v],values[v+1],values[v+2]);
          high=Math.max(high,values[v],values[v+1],values[v+2]);
        }
        // Limit ringing on line art and high-contrast lettering.
        const margin=Math.min(7,(high-low)*.065);
        for(let phase=0;phase<4;phase++){
          const o=start+(phase&1)*4+(phase>>1)*pitch,m=base+phase*25;
          let sum=0;
          for(let j=0;j<25;j++)sum+=model[m+j]*values[i+j];
          sum=Math.max(low-margin,Math.min(high+margin,sum));
          if(channel===3)dst[o+3]=sum;
          else {
            if(!transparent)dst[o+3]=255;
            dst[o+channel]=dst[o+3]?sum*255/dst[o+3]:0;
          }
        }
      }
    }
  }
  progress(1);
  return dst;
}
