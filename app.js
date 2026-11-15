const stops=[["saenz","Dr. A. Sáenz"],["soldati","Villa Soldati"],["illia","Pte. Illia"],["lugano","Villa Lugano"],["madero","Villa Madero"],["fournier","M. Del Fournier"],["tapiales","Tapiales"],["castello","Ing. Castello / Km 12"],["querandi","Querandí"],["laferrere","Laferrere"],["duarte","M. Eva Duarte"],["independencia","Independencia"],["catan","González Catán"],["bonzi","Aldo Bonzi"],["mendeville","María S. de Mendeville"],["ingenieros","José Ingenieros"],["villegas","J. Villegas"],["casanova","Isidro Casanova"],["castillo","Rafael Castillo"],["gomez","Merlo Gómez"],["libertad","Libertad"],["marinos","Marinos del Crucero Gral. Belgrano"]];
const $=id=>document.getElementById(id),fmt=n=>String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
const localDate=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
let mode="arrival",schedules=null;
stops.forEach(([id,name])=>["from","to"].forEach(k=>$(k).add(new Option(name,id))));
$("from").value="saenz";$("to").value="catan";$("date").value=localDate();
pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
function setMode(m){mode=m;$("arrive").classList.toggle("active",m==="arrival");$("leave").classList.toggle("active",m==="departure");$("timeLabel").firstChild.textContent=m==="arrival"?"Quiero llegar a las":"Quiero salir a las";}
$("arrive").onclick=()=>setMode("arrival");$("leave").onclick=()=>setMode("departure");
$("swap").onclick=()=>{const v=$("from").value;$("from").value=$("to").value;$("to").value=v;search();};
function message(msg){$("results").innerHTML='<div class="empty">'+msg+'</div>';}
const forwardX=[81.9,103.1,124.4,145.7,166.9,188.3,210.2,231.2,252.4,273.7,294.8,316.2,337.3,364.2,385,406,427.5,448.6,469.8,491.2,512.4,534.1];
const reverseX=[81.9,103.1,124.4,145.7,166.9,188.3,210.2,231.2,252.4,280.9,301.9,323.2,344.6,365.6,386.6,408,429.3,450.3,471.3,493.1,514.5,535.4];
const reverseIds=["marinos","libertad","gomez","castillo","casanova","villegas","ingenieros","mendeville","bonzi","catan","independencia","duarte","laferrere","querandi","castello","tapiales","fournier","madero","lugano","illia","soldati","saenz"];
const forwardIds=stops.map(s=>s[0]);
async function loadTimetable(){
 const pdf=await pdfjsLib.getDocument("/api/timetable").promise;
 const pages=[];
 for(let pi=1;pi<=6;pi++){
  const page=await pdf.getPage(pi),content=await page.getTextContent();
  const items=content.items.filter(x=>x.str&&x.str.trim()).map(x=>({s:x.str.trim(),x:x.transform[4],y:x.transform[5],w:x.width}));
  const centers=pi%2===1?forwardX:reverseX,ids=pi%2===1?forwardIds:reverseIds;
  const rows=[];
  for(const item of items){
   if(/^\d{4}$/.test(item.s)&&item.x<75&&item.y>90&&item.y<900){
    const vals={};
    for(const t of items){
     if(Math.abs(t.y-item.y)<1.8&&/^\d{2}:\d{2}$/.test(t.s)){
      const center=t.x+t.w/2;
      let ix=0;for(let j=1;j<centers.length;j++)if(Math.abs(centers[j]-center)<Math.abs(centers[ix]-center))ix=j;
      if(Math.abs(centers[ix]-center)<9){const [h,m]=t.s.split(":").map(Number);vals[ids[ix]]=h*60+m;}
     }
    }
    rows.push([item.s,vals]);
   }
  }
  pages.push(rows);
 }
 return {
  weekday:[...pages[0],...pages[1]],
  saturday:[...pages[2],...pages[3]],
  sunday:[...pages[4],...pages[5]]
 };
}
function search(){
 if(!schedules){message("Cargando el diagrama oficial…");return;}
 const from=$("from").value,to=$("to").value,target=$("time").value.split(":").reduce((a,v,i)=>a+(i?+v:+v*60),0),date=$("date").value;
 if(!date){message("Elegí el día del viaje.");return;}
 const wd=new Date(date+"T12:00:00").getDay(),key=wd===0?"sunday":wd===6?"saturday":"weekday";
 const dayLabel=wd===0?"Domingo / feriado":wd===6?"Sábado":"Lunes a viernes";
 const label=new Date(date+"T12:00:00").toLocaleDateString("es-AR",{weekday:"long",day:"numeric",month:"long"});
 $("hint").textContent=label+" · "+dayLabel+" · "+(mode==="arrival"?"Llegada":"Salida")+" objetivo "+$("time").value;
 if(from===to){message("Elegí dos estaciones diferentes.");return;}
 const found=[];
 for(const [train,times] of schedules[key]){
  if(times[from]===undefined||times[to]===undefined)continue;
  const dep=times[from],arr=times[to];if(dep>=arr)continue;
  const delta=mode==="arrival"?target-arr:dep-target;if(delta<0)continue;
  found.push({train,dep,arr,duration:arr-dep,delta});
 }
 found.sort((a,b)=>a.delta-b.delta||a.dep-b.dep);
 const results=found.slice(0,3);
 if(!results.length){message("No hay servicios en el diagrama que cumplan ese horario para este recorrido. Probá otro horario o sentido.");return;}
 $("results").innerHTML=results.map((r,i)=>'<article class="trip"><div class="trip-top"><span class="train">TREN N° '+r.train+'</span>'+(i===0?'<span class="best">MÁS CERCANO</span>':'')+'</div><div class="times"><div><span class="time-label">SALIDA</span><strong>'+fmt(r.dep)+'</strong><span class="station">'+stops.find(s=>s[0]===from)[1]+'</span></div><div class="dur"><div class="rail"></div>'+r.duration+' min</div><div class="arr"><span class="time-label">LLEGADA</span><strong>'+fmt(r.arr)+' <small>('+r.duration+' min)</small></strong><span class="station">'+stops.find(s=>s[0]===to)[1]+'</span></div></div><div class="foot"><span>'+(mode==="arrival"?"Llega "+(r.delta===0?"a la hora":r.delta+" min antes"):"Sale "+(r.delta===0?"a la hora":r.delta+" min después"))+'</span><span>Diagrama oficial · 25/05/2026</span></div></article>').join("");
}
$("search").onclick=search;
["date","time","from","to"].forEach(id=>$(id).addEventListener("change",search));
loadTimetable().then(data=>{schedules=data;search();}).catch(err=>{console.error(err);message("No se pudo leer el PDF oficial. Recargá la página o consultá el cronograma publicado por Trenes Argentinos.");});
