function initWork(requestedProject) {
  const room = main.querySelector('.work-v40');
  const grid = room.querySelector('.archive-grid');
  const cards = [...grid.querySelectorAll('.archive-card')];
  const categories = [...room.querySelectorAll('.archive-filters button')];
  const announcement = room.querySelector('#project-announcement');
  const orbit = room.querySelector('.orbit-view');
  const stage = room.querySelector('.orbit-stage');
  const modeButtons = [...room.querySelectorAll('[data-archive-mode]')];
  const read = room.querySelector('[data-orbit-read]');
  const name = room.querySelector('.orbit-name');
  const desc = room.querySelector('.orbit-description');
  const counter = room.querySelector('.orbit-counter');
  const order = ['kt','garment','signal','console','depths','lolla','team','pixel','kumo'];
  const visuals = {
    kt:{type:'duo',primary:'/media/1c164b2491a9317.webp',secondary:'/media/7875c0e297400ff.webp'},
    garment:{type:'stack',primary:'/media/2add85eedf867de.webp',secondary:'/media/fe42f5372a161b4.webp'},
    signal:{type:'single',primary:'/media/152af4da164593c.webp'},

    console:{type:'single',primary:'/media/713f44488438c9c.jpg'},
    depths:{type:'single',primary:'/media/fd5d854c3d35865.webp'},
    lolla:{type:'single',primary:'/media/24d94a6ad9de22a.webp',frame:'report'},
    team:{type:'single',primary:'/media/b149a5351b160dc.webp'},
    pixel:{type:'single',primary:'/media/7aea56589e4c1c6.webp',frame:'app'},
    kumo:{type:'single',primary:'/media/a0f48f27c9667e0.webp'}
  };
  function createVisual(id, nameText) {
    const visual = visuals[id];
    const shell = document.createElement('div');
    shell.className = 'orbit-mockup ' + visual.type;
    shell.dataset.project = id;
    if (visual.type === 'title') {
      const card = document.createElement('div');
      card.className = 'orbit-title-card'; card.textContent = visual.title || nameText;
      shell.append(card); return shell;
    }
    const makeFrame = (kind, src) => {
      const figure = document.createElement('span'); figure.className = 'mockup-' + kind;
      const img = document.createElement('img'); img.className = 'mockup-screen';
      img.dataset.source = src; img.alt = nameText+' interface'; img.decoding = 'async'; img.draggable = false;
      figure.append(img); return figure;
    };
    shell.append(makeFrame('browser', visual.primary));
    if (visual.type === 'duo') shell.append(makeFrame('phone', visual.secondary));
    if (visual.type === 'stack') shell.append(makeFrame('browser', visual.secondary));
    return shell;
  }
  const entries = order.map(id => {
    const card = cards.find(c => c.querySelector('[data-project]').dataset.project === id);
    const button = card.querySelector('[data-project]');
    const projectName = button.querySelector('.archive-name').textContent;
    const panel = document.createElement('button');
    panel.type = 'button'; panel.className = 'orbit-panel';
    panel.dataset.project = id;
    panel.classList.add('is-' + (visuals[id]?.type || 'single'));
    panel.setAttribute('aria-label', projectName);
    panel.append(createVisual(id, projectName));
    stage.append(panel);
    return { id, card, button, panel, name: projectName,
      description: button.querySelector('.archive-description').textContent,
      label: button.querySelector('.archive-read').textContent };
  });
  let wheelStart=0; let position = 0, target = 0, focusIndex = 0, frame = 0, mode = 'orbit', drag = null, suppressClick = false, wheelTimer = 0, wheelActive = false;
  const count = entries.length;
  const mod = n => ((n % count) + count) % count;
  const signed = n => mod(n + count / 2) - count / 2;
  const lerp = (a,b,t) => a+(b-a)*t;
  function updateCaption(index) {
    focusIndex = index;
    const e = entries[index];
    name.textContent = e.name; desc.textContent = e.description;
    counter.textContent = String(index+1).padStart(2,'0') + ' / ' + String(count).padStart(2,'0');
    read.textContent = e.label;
    announcement.textContent = e.name + ', project ' + (index+1) + ' of ' + count;
  }
  let metrics = null, settle = null;
  function measure() {
    const width = stage.clientWidth, height = stage.clientHeight;
    if (!width || !height) return;
    const narrow = width <= 760;
    const baseWidth = Math.min(width * (narrow ? .795 : .47), 830, height * 1.32);
    const baseHeight = baseWidth * (narrow ? .63 : .594);
    metrics = { width, narrow, step: narrow ? width*.71 : Math.min(width*.42,(width+baseWidth*.76)/3.28) };
    for (const {panel} of entries) { panel.style.width=baseWidth+'px'; panel.style.height=baseHeight+'px'; }
  }
  function paint() {
    if (!metrics) return;
    const {width,narrow,step}=metrics;
    const selected = mod(Math.round(position));
    entries.forEach((e, i) => {
      const d = signed(i - position), a = Math.abs(d), sign = Math.sign(d);
      const x=d*step;
      const scale=1-Math.min(1,a)*(narrow?.23:.34);
      const y=0, rot=sign*Math.min(14,a*14);
      const visible=a<1.85;
      const opacity=1-Math.min(a,1)*.4-Math.max(0,a-1)*.68;
      if (!visible) {
        if (e.visible !== false) { e.panel.style.visibility='hidden'; e.panel.style.opacity='0'; e.panel.tabIndex=-1; e.panel.setAttribute('aria-hidden','true'); e.panel.setAttribute('aria-current','false'); }
        e.visible=false; e.current=false; return;
      }
      if (e.visible !== true) {
        for (const img of e.panel.querySelectorAll('img[data-source]')) {
          img.fetchPriority = a < .5 ? 'high' : 'low';
          if (img.dataset.source === visuals.kt.primary) {
            const source = document.querySelector('link[imagesrcset]');
            img.sizes = source.imageSizes;
            img.srcset = source.imageSrcset;
          }
          img.src = img.dataset.source;
          delete img.dataset.source;
        }
 e.panel.style.visibility='visible'; e.panel.setAttribute('aria-hidden','false'); e.visible=true; }
      e.panel.style.transform = `translate(-50%,-50%) translate3d(${x}px,${y}px,${-a*100}px) rotateY(${-rot}deg) scale(${scale})`;
      e.panel.style.opacity = visible ? opacity : 0;
      e.panel.style.zIndex = String(100 - Math.round(a*20));
      const current=i===selected;
      if(e.current!==current){ e.panel.tabIndex=current?0:-1; e.panel.setAttribute('aria-current',String(current)); e.current=current; }
    });
    if (selected !== focusIndex) updateCaption(selected);
  }
  // Coalesce input to a single transform-only paint per animation frame.
  function tick(now) {
    frame=0;
    if(!room.isConnected || mode!=='orbit')return;
    if(drag?.moved) position=target;
    else if(wheelActive){position=motionPreference.matches?target:lerp(position,target,.34);if(Math.abs(position-target)>.002)refresh();else position=target;}
    else if(settle){
      const t=Math.min(1,(now-settle.start)/settle.duration);
      position=lerp(settle.from,target,1-Math.pow(1-t,3));
      if(t>=1){position=target;settle=null;}
    } else position=target;
    paint();
    if(settle) refresh();
    else if(!drag && Math.abs(position)>count*20){position=mod(position);target=position;}
  }
  function refresh(){if(!frame)frame=requestAnimationFrame(tick);}
  function go(n){
    clearTimeout(wheelTimer);wheelActive=false;
    target=Math.round(n);
    if(motionPreference.matches){settle=null;position=target;paint();return;}
    settle={from:position,start:performance.now(),duration:Math.min(230,110+Math.abs(target-position)*100)};
    refresh();
  }
  function filter(category) {
    grid.dataset.active = category;
    categories.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.category === category)));
    cards.forEach(card => card.hidden = category !== 'all' && card.dataset.projectCategory !== category);
    announcement.textContent = cards.filter(c=>!c.hidden).length + ' projects';
  }
  function setMode(value) {
    mode = value;
    orbit.hidden = value !== 'orbit';
    room.querySelector('.index-view').hidden = value !== 'index';
    modeButtons.forEach(b=>b.setAttribute('aria-pressed', String(b.dataset.archiveMode===value)));
    room.dataset.mode = value;
    if (value === 'orbit') { measure(); refresh(); }
  }
  function openProject(id, trigger) {
    hideCurtain(); finishOpeningIntro?.(); layerTrigger=trigger;
    openSequenceReader(id);
  }
  categories.forEach(b => b.addEventListener('click', () => filter(b.dataset.category)));
  modeButtons.forEach(b => b.addEventListener('click', () => setMode(b.dataset.archiveMode)));
  entries.forEach((e,i) => {
    e.button.addEventListener('click', event=>{if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();openProject(e.id,e.button);});
    e.panel.addEventListener('click', (event) => {
      if ((suppressClick && event.detail!==0) || drag?.moved) return;
      if (i === mod(Math.round(position))) openProject(e.id,e.panel);
      else go(Math.round(position)+signed(i-Math.round(position)));
    });
  });
  read.addEventListener('click',()=>openProject(entries[focusIndex].id,read));
  stage.addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.key==='ArrowLeft'||e.key==='ArrowRight') { e.preventDefault(); go(Math.round(target)+(e.key==='ArrowLeft'?-1:1)); stage.focus({preventScroll:true}); }
  });
  // Continuous wheel/trackpad movement, with a single snap after input stops.
  function browseWheel(e){
    if (e.ctrlKey || e.metaKey || dialog.open || drag || mode!=='orbit') return;
    if(gesture.axis!=='x')return;
    const delta=(e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX)*(e.deltaMode===1?16:e.deltaMode===2?stage.clientWidth:1);
    if(!delta)return;e.preventDefault();e.stopPropagation();
    if(!wheelActive){wheelStart=Math.round(position);target=position;settle=null;wheelActive=true;}
    const travel=Math.max(145,Math.min((metrics?.width||400)*.22,280));
    target=Math.max(wheelStart-1,Math.min(wheelStart+1,target+delta/Math.min(195,travel)));refresh();
    clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>go(Math.round(target)),125);
  }
  stage.addEventListener('wheel',browseWheel,{passive:false});
  room.addEventListener('wheel',e=>{if(!stage.contains(e.target)&&gesture.axis==='x')browseWheel(e)},{passive:false});
  stage.addEventListener('dragstart',e=>e.preventDefault());
  stage.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0 || dialog.open || drag) return;
    suppressClick=false;
    clearTimeout(wheelTimer);wheelActive=false;settle=null;target=position;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,origin:Math.round(target),startPosition:position,dx:0,moved:false};
  });
  // Listen on the window so releasing outside the stage still settles correctly.
  const moveDrag = e=>{
    if (!drag || drag.id!==e.pointerId) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved){
      if(Math.abs(dx)<8 || Math.abs(dx)<Math.abs(dy)*1.2)return;
      drag.moved=true;
      settle=null;
      try { stage.setPointerCapture(e.pointerId); } catch {}
      stage.classList.add('is-dragging');
    }
    drag.dx=dx;
    const travel=Math.max(110,Math.min((metrics?.width||400)*.23,280));
    const progress=Math.max(-1,Math.min(1,-dx/travel));
    // Direct tracking with a hard limit: one neighbour in either direction.
    target=Math.max(drag.origin-1,Math.min(drag.origin+1,drag.startPosition+progress)); refresh();
  };
  function endDrag(e,cancelled=false){
    if(!drag || drag.id!==e.pointerId)return;
    const active=drag; drag=null;
    if(active.moved){
      suppressClick=true;
      const dx=cancelled?0:e.clientX-active.x;
      const threshold=Math.max(26,Math.min(64,(metrics?.width||400)*.07));
      const step=Math.abs(dx)>=threshold ? -Math.sign(dx) : 0;
      go(active.origin+step);
      stage.classList.remove('is-dragging');
    }
    if(stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
  }
  // Consume the click generated by a drag, without a timer or click-through.
  stage.addEventListener('click',e=>{if(suppressClick && e.detail!==0){e.preventDefault();e.stopImmediatePropagation();suppressClick=false;}},true);
  const upDrag=e=>endDrag(e), cancelDrag=e=>endDrag(e,true);
  window.addEventListener('pointermove',moveDrag);
  window.addEventListener('pointerup',upDrag);
  window.addEventListener('pointercancel',cancelDrag);
  stage.addEventListener('lostpointercapture',e=>{if(e.target===stage)cancelDrag(e);});
  const observer = new ResizeObserver(()=>{ if(!room.isConnected){observer.disconnect();return;}if(mode==='orbit'){measure();refresh();} });observer.observe(stage);
  // A route change removes this room. Stop its observer and pending animation.
  const cleanup = new MutationObserver(()=>{if(!room.isConnected){clearTimeout(wheelTimer);observer.disconnect();cleanup.disconnect();cancelAnimationFrame(frame);window.removeEventListener('pointermove',moveDrag);window.removeEventListener('pointerup',upDrag);window.removeEventListener('pointercancel',cancelDrag);}});cleanup.observe(main,{childList:true});
  syncProject=id=>{
    const i=entries.findIndex(e=>e.id===id);if(i<0||!room.isConnected)return;
    settle=null; clearTimeout(wheelTimer);wheelActive=false;
    position=target=i;updateCaption(i);
    if(mode==='orbit'){paint();layerTrigger=entries[i].panel;}
  };
  selectRequestedProject = id => {
    const i = entries.findIndex(e=>e.id===id); if(i<0)return;
    settle=null;position=i;target=i;updateCaption(i);setMode('orbit');paint();openProject(id,read);
  };
  filter('all');setMode('orbit');updateCaption(0);measure();paint();
  if(requestedProject)selectRequestedProject(requestedProject);
}

// Use the same accessible, cacheable document for standalone and in-dialog readers.
function openSequenceReader(id) {
  const entry = [...main.querySelectorAll('.archive-entry')].find(a => a.dataset.project === id);
  if (!entry) return;
  syncProject?.(id);
  const frame = document.createElement('iframe');
  frame.title = entry.querySelector('.archive-name').textContent + ' case study';
  frame.src = entry.href;
  dialog.classList.add('sequence-reader');
  layerContent.replaceChildren(frame);
  if (!dialog.open) { dialog.classList.remove('is-closing'); dialog.showModal(); }
  frame.focus();
}
window.addEventListener('message', event => {
  const frame = layerContent.querySelector('iframe');
  if (event.origin !== location.origin || !frame || event.source !== frame.contentWindow || !event.data?.dsReader) return;
  if (event.data.action === 'close') closeLayer();
  if (event.data.action === 'switch') openSequenceReader(event.data.id);
});
initWork(params.get('project'));
