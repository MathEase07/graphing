// Improved Conic Grapher — multiple conics, auto-color, auto-zoom, responsive.
// Uses JSXGraph for rendering parametric curves/points.
const board = JXG.JSXGraph.initBoard('board', {boundingbox: [-10,10,10,-10], axis:true, grid:true, keepaspectratio:false, showNavigation:true});
const colors = ['#e6194b','#3cb44b','#4363d8','#f58231','#911eb4','#46f0f0','#f032e6','#fabebe','#008080','#e6beff'];

let conics = []; // {id, type, params, color, jsxObjects:[]}
let nextId = 1;
let colorIdx = 0;

const paramPanel = document.getElementById('paramPanel');
const conicList = document.getElementById('conicList');
const addConicBtn = document.getElementById('addConicBtn');
const clearBtn = document.getElementById('clearBtn');
const tabs = document.querySelectorAll('.tab');

let currentShape = 'circle';
tabs.forEach(t=>t.addEventListener('click', ()=>{ tabs.forEach(x=>x.classList.remove('active')); t.classList.add('active'); currentShape=t.dataset.shape; renderParamPanel(); }));

function makeInput(name, label, value, attrs={}){
  const wrap = document.createElement('div'); wrap.className='param';
  const lab = document.createElement('label'); lab.textContent = label; lab.htmlFor = name;
  const inp = document.createElement('input'); inp.id = name; inp.value = value; Object.entries(attrs).forEach(([k,v])=>inp.setAttribute(k,v));
  wrap.appendChild(lab); wrap.appendChild(inp);
  return wrap;
}

function renderParamPanel(){
  paramPanel.innerHTML = '';
  if(currentShape==='circle'){
    const r = makeInput('r','Radius (r)', '3', {type:'number',step:'any'});
    const h = makeInput('h','Center x (h)', '0', {type:'number',step:'any'});
    const k = makeInput('k','Center y (k)', '0', {type:'number',step:'any'});
    paramPanel.appendChild(r); paramPanel.appendChild(h); paramPanel.appendChild(k);
  } else if(currentShape==='parabola'){
    const p = makeInput('p','Focus parameter (p)', '1', {type:'number',step:'any'});
    const h = makeInput('h','Vertex x (h)', '0', {type:'number',step:'any'});
    const k = makeInput('k','Vertex y (k)', '0', {type:'number',step:'any'});
    const ori = document.createElement('div'); ori.className='param'; ori.innerHTML = '<label>Orientation</label><select id="ori"><option value="up">Up</option><option value="down">Down</option><option value="left">Left</option><option value="right">Right</option></select>';
    paramPanel.appendChild(p); paramPanel.appendChild(h); paramPanel.appendChild(k); paramPanel.appendChild(ori);
  } else if(currentShape==='ellipse' || currentShape==='hyperbola'){
    const a = makeInput('a','a', currentShape==='ellipse'?'4':'3', {type:'number',step:'any'});
    const b = makeInput('b','b', currentShape==='ellipse'?'2':'2', {type:'number',step:'any'});
    const h = makeInput('h','Center x (h)', '0', {type:'number',step:'any'});
    const k = makeInput('k','Center y (k)', '0', {type:'number',step:'any'});
    const rot = makeInput('rot','Rotation (deg)', '0', {type:'number',step:'any'});
    paramPanel.appendChild(a); paramPanel.appendChild(b); paramPanel.appendChild(h); paramPanel.appendChild(k); paramPanel.appendChild(rot);
  }
}

function parseParamsFromPanel(){
  const vals = {};
  Array.from(paramPanel.querySelectorAll('input,select')).forEach(inp=>{ vals[inp.id]= isFinite(parseFloat(inp.value)) ? parseFloat(inp.value) : inp.value; });
  return vals;
}

function addConicFromPanel(){
  const params = parseParamsFromPanel();
  const id = nextId++;
  const color = colors[colorIdx % colors.length]; colorIdx++;
  const conic = {id, type: currentShape, params, color, jsxObjects:[], collapsed:false};
  conics.push(conic);
  createConicCard(conic);
  plotAll();
}

function createConicCard(conic){
  const card = document.createElement('div'); card.className='conic-card'; card.id='conic-'+conic.id;
  const header = document.createElement('div'); header.className='card-header';
  const title = document.createElement('div'); title.className='card-title'; title.textContent = conic.type.charAt(0).toUpperCase()+conic.type.slice(1)+' — id '+conic.id;
  const controls = document.createElement('div'); controls.className='card-controls';
  const colorPill = document.createElement('div'); colorPill.className='color-pill'; colorPill.style.background = conic.color;
  colorPill.title = 'Click to change color';
  colorPill.addEventListener('click', ()=>{ conic.color = pickNextColor(conic.color); colorPill.style.background=conic.color; plotAll(); });
  const toggleBtn = document.createElement('button'); toggleBtn.className='small-btn'; toggleBtn.textContent='▾';
  const removeBtn = document.createElement('button'); removeBtn.className='small-btn remove'; removeBtn.textContent='🗑';
  controls.appendChild(colorPill); controls.appendChild(toggleBtn); controls.appendChild(removeBtn);
  header.appendChild(title); header.appendChild(controls);
  const body = document.createElement('div'); body.className='card-body open';
  // populate body with inputs (clone panel inputs and bind)
  const clone = paramPanel.cloneNode(true);
  // give unique ids per card by appending -{id}
  clone.querySelectorAll('input,select').forEach(el=>{ el.id = el.id + '-' + conic.id; el.value = (conic.params && (conic.params[el.id.split('-')[0]]!==undefined)) ? conic.params[el.id.split('-')[0]] : el.value; el.addEventListener('input', ()=>{ updateConicParamsFromCard(conic, clone); }); });
  body.appendChild(clone);
  header.addEventListener('click', ()=>{ body.classList.toggle('open'); conic.collapsed = !body.classList.contains('open'); });
  removeBtn.addEventListener('click', ()=>{ conics = conics.filter(c=>c.id!==conic.id); card.remove(); plotAll(); });
  card.appendChild(header); card.appendChild(body);
  conicList.prepend(card);
}

function updateConicParamsFromCard(conic, clonePanel){
  const newParams = {};
  clonePanel.querySelectorAll('input,select').forEach(el=>{ const origId = el.id.split('-')[0]; newParams[origId] = isFinite(parseFloat(el.value)) ? parseFloat(el.value) : el.value; });
  conic.params = newParams;
  plotAll();
}

function pickNextColor(current){
  const i = colors.indexOf(current);
  return colors[(i+1) % colors.length];
}

function clearBoardKeepGrid(){
  // remove all JSX objects we created, but keep axes/grid
  conics.forEach(c=>{ (c.jsxObjects||[]).forEach(o=>{ try{ board.removeObject(o); }catch(e){} }); c.jsxObjects = []; });
}

function sampleConicPoints(conic, num=360){
  const pts = [];
  const p = conic.params;
  if(conic.type==='circle'){
    const h = p.h||0, k=p.k||0, r=p.r||1;
    for(let i=0;i<num;i++){ const t = 2*Math.PI*i/num; pts.push([h + r*Math.cos(t), k + r*Math.sin(t)]); }
  } else if(conic.type==='ellipse'){
    const h=p.h||0,k=p.k||0,a=p.a||3,b=p.b||2, rot=(p.rot||0)*Math.PI/180;
    for(let i=0;i<num;i++){ const t=2*Math.PI*i/num; let x=a*Math.cos(t), y=b*Math.sin(t); const xr = x*Math.cos(rot)-y*Math.sin(rot); const yr = x*Math.sin(rot)+y*Math.cos(rot); pts.push([h+xr,k+yr]); }
  } else if(conic.type==='parabola'){
    const h=p.h||0,k=p.k||0,pp=p.p||1, ori=p.ori||'up';
    // param t — vertex form y = (1/(4p)) x^2 for vertical; we'll param by s
    for(let i=0;i<num;i++){
      const s = (i-num/2)/(num/40); // spread
      let x=0,y=0;
      if(ori==='up'){ x = s; y = (s*s)/(4*pp); }
      else if(ori==='down'){ x = s; y = -(s*s)/(4*pp); }
      else if(ori==='right'){ y = s; x = (s*s)/(4*pp); }
      else { y = s; x = -(s*s)/(4*pp); }
      pts.push([h + x, k + y]);
    }
  } else if(conic.type==='hyperbola'){
    const h=p.h||0,k=p.k||0,a=p.a||3,b=p.b||2,rot=(p.rot||0)*Math.PI/180;
    for(let i=0;i<num;i++){
      const t = (i/num)*6 - 3; // sample across -3..3
      const x = a*Math.cosh(t), y = b*Math.sinh(t);
      const xr = x*Math.cos(rot)-y*Math.sin(rot); const yr = x*Math.sin(rot)+y*Math.cos(rot);
      pts.push([h + xr, k + yr]); pts.push([h - xr, k - yr]); // both branches
    }
  }
  return pts;
}

function plotAll(){
  // remove previous conic objects but keep axes/grid
  clearBoardKeepGrid();
  let allPoints = [];
  conics.forEach(conic=>{
    const pts = sampleConicPoints(conic, 360);
    allPoints = allPoints.concat(pts);
    // create a JSX curve for this conic
    const objs = [];
    if(conic.type==='circle' || conic.type==='ellipse'){
      // parametric curve using t 0..2pi
      const p = conic.params;
      const color = conic.color;
      const fnx = function(t){ if(conic.type==='circle'){ const h=(p.h||0),k=(p.k||0),r=(p.r||1); return h + r*Math.cos(t); } else { const h=(p.h||0),k=(p.k||0),a=(p.a||3),b=(p.b||2),rot=(p.rot||0)*Math.PI/180; const x=a*Math.cos(t), y=b*Math.sin(t); return h + x*Math.cos(rot)-y*Math.sin(rot); } };
      const fny = function(t){ if(conic.type==='circle'){ const h=(p.h||0),k=(p.k||0),r=(p.r||1); return k + r*Math.sin(t); } else { const h=(p.h||0),k=(p.k||0),a=(p.a||3),b=(p.b||2),rot=(p.rot||0)*Math.PI/180; const x=a*Math.cos(t), y=b*Math.sin(t); return k + x*Math.sin(rot)+y*Math.cos(rot); } };
      const curve = board.create('curve',[fnx,fny,0,2*Math.PI], {strokeColor: color, strokeWidth:2, dash:0});
      objs.push(curve);
    } else if(conic.type==='parabola'){
      const p = conic.params; const color = conic.color;
      const ori = p.ori || 'up';
      const fnx = function(t){ // t from -10..10
        if(ori==='up' || ori==='down'){ return (p.h||0) + t; } else { const s = (p.h||0) ; return (p.h||0) + ((ori==='right')? (t*t)/(4*(p.p||1)) : -(t*t)/(4*(p.p||1))); }
      };
      const fny = function(t){
        if(ori==='up'){ return (p.k||0) + (t*t)/(4*(p.p||1)); }
        if(ori==='down'){ return (p.k||0) - (t*t)/(4*(p.p||1)); }
        if(ori==='right'){ return (p.k||0) + t; }
        return (p.k||0) + t;
      };
      const curve = board.create('curve',[fnx,fny,-50,50], {strokeColor: color, strokeWidth:2});
      objs.push(curve);
    } else if(conic.type==='hyperbola'){
      const p = conic.params; const color = conic.color; const rot = (p.rot||0)*Math.PI/180;
      // two parametric curves for branches using t in [-3,3]
      const fnx1 = function(t){ const a=p.a||3,b=p.b||2; const x=a*Math.cosh(t), y=b*Math.sinh(t); return (p.h||0) + x*Math.cos(rot)-y*Math.sin(rot); };
      const fny1 = function(t){ const a=p.a||3,b=p.b||2; const x=a*Math.cosh(t), y=b*Math.sinh(t); return (p.k||0) + x*Math.sin(rot)+y*Math.cos(rot); };
      const fnx2 = function(t){ const a=p.a||3,b=p.b||2; const x=-a*Math.cosh(t), y=b*Math.sinh(t); return (p.h||0) + x*Math.cos(rot)-y*Math.sin(rot); };
      const fny2 = function(t){ const a=p.a||3,b=p.b||2; const x=-a*Math.cosh(t), y=b*Math.sinh(t); return (p.k||0) + x*Math.sin(rot)+y*Math.cos(rot); };
      objs.push(board.create('curve',[fnx1,fny1,-3,3], {strokeColor: color, strokeWidth:2}));
      objs.push(board.create('curve',[fnx2,fny2,-3,3], {strokeColor: color, strokeWidth:2}));
    }
    conic.jsxObjects = objs;
  });

  board.update();
  // auto-zoom to fit allPoints with padding
  if(allPoints.length>0){
    let minx=Infinity,maxx=-Infinity,miny=Infinity,maxy=-Infinity;
    allPoints.forEach(p=>{ if(p[0]<minx)minx=p[0]; if(p[0]>maxx)maxx=p[0]; if(p[1]<miny)miny=p[1]; if(p[1]>maxy)maxy=p[1]; });
    // add padding
    const dx = maxx - minx || 1; const dy = maxy - miny || 1;
    const padx = dx*0.2 + 1; const pady = dy*0.2 + 1;
    board.setBoundingBox([minx - padx, maxy + pady, maxx + padx, miny - pady]);
  }
}

// wire up buttons
addConicBtn.addEventListener('click', ()=>{ addConicFromPanel(); });
clearBtn.addEventListener('click', ()=>{ // clear all conics but keep axes/grid
  // remove JSX objects and empty conics list
  conics.forEach(c=>{ (c.jsxObjects||[]).forEach(o=>{ try{ board.removeObject(o); }catch(e){} }); });
  conics = []; conicList.innerHTML=''; plotAll();
});

// initial render
renderParamPanel();


// === Preview Conic Logic ===
let previewConic = null;

function updatePreviewConic() {
  if (!currentShape) return;
  // remove old preview if exists
  if (previewConic) {
    try { board.removeObject(previewConic); } catch(e) {}
    previewConic = null;
  }
  const params = getCurrentParams();
  if (!params) return;
  const color = "#888"; // grey for preview
  previewConic = plotConic(currentShape, params, color, true); // true=not permanent
  autoZoom();
}

document.getElementById("paramPanel").addEventListener("input", function(e){
  updatePreviewConic();
});

// When adding a conic, remove preview
addBtn.addEventListener("click", function(){
  if (previewConic) {
    try { board.removeObject(previewConic); } catch(e) {}
    previewConic = null;
  }
});