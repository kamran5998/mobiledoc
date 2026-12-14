// One-time pickup selection on OpenStreetMap tiles. Drag to pan, tap to select.
function mountMap(el,initial,picked,change){
 let center=initial.slice(),zoom=14,marker=picked?.slice(),drag=null;
 const size=()=>256*2**zoom;
 function xy([lat,lon]){let n=size(),a=Math.max(-85,Math.min(85,lat))*Math.PI/180;return [(lon+180)/360*n,(1-Math.asinh(Math.tan(a))/Math.PI)/2*n]}
 function ll(x,y){let n=size();return [Math.atan(Math.sinh(Math.PI*(1-2*Math.max(0,Math.min(n,y))/n)))*180/Math.PI,((x/n*360)%360+360)%360-180]}
 function draw(){let [cx,cy]=xy(center),w=el.clientWidth,h=el.clientHeight,x0=cx-w/2,y0=cy-h/2,n=2**zoom;let out='';for(let x=Math.floor(x0/256);x<=Math.floor((x0+w)/256);x++)for(let y=Math.max(0,Math.floor(y0/256));y<=Math.min(n-1,Math.floor((y0+h)/256));y++)out+='<img alt="" draggable="false" src="https://tile.openstreetmap.org/'+zoom+'/'+((x%n+n)%n)+'/'+y+'.png" style="left:'+(x*256-x0)+'px;top:'+(y*256-y0)+'px">';if(marker){let [x,y]=xy(marker);out+='<i class="pin" style="left:'+(x-x0)+'px;top:'+(y-y0)+'px"></i>'}el.innerHTML=out+'<small><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></small>'}
 function select(p,z){if(typeof z==='number')zoom=Math.min(19,Math.max(5,z));marker=p.slice();center=p.slice();change(p);draw()}
 el.onpointerdown=e=>{if(e.target.closest('a'))return;drag={x:e.clientX,y:e.clientY,start:xy(center)};el.setPointerCapture(e.pointerId)};
 el.onpointermove=e=>{if(!drag)return;center=ll(drag.start[0]-(e.clientX-drag.x),drag.start[1]-(e.clientY-drag.y));draw()};
 el.onpointerup=e=>{if(!drag)return;let d=drag;drag=null;if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<6){let r=el.getBoundingClientRect(),[cx,cy]=xy(center);select(ll(cx+e.clientX-r.left-r.width/2,cy+e.clientY-r.top-r.height/2))}};
 el.onpointercancel=()=>drag=null;draw();return {select,zoom(v){zoom=Math.min(19,Math.max(5,zoom+v));draw()}}
}
