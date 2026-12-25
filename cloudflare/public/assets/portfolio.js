'use strict';

const root = document.documentElement;
const main = document.querySelector('#main');
const masthead = document.querySelector('.masthead');
const themeColor = document.querySelector('meta[name="theme-color"]');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const curtain = document.querySelector('#curtain');
const curtainWord = document.querySelector('#curtain-word');
const wordmarks = document.querySelector('#section-wordmarks').content;
const pageOrder = ['opening', 'work', 'journal', 'about', 'contact'];
const pageLinks = [...document.querySelectorAll('.masthead [data-page-link], .site-contact nav [data-page-link]')];
const previewPages = new Map([...document.querySelectorAll('[data-preview-page]')].map(
  template => [template.dataset.previewPage, template]
));
const preview = false;
const routeNames={opening:'',work:'work/',journal:'journal/',about:'about',contact:'contact'};
const params = new URLSearchParams(location.search);
const fromPage = params.get('ds-turn');
let page = document.querySelector('meta[name="ds-page"]').content;
let turn;
let arrival;
let wheelDistance = 0;
let lastWheel = 0;
let armedAfter = performance.now() + (fromPage ? 680 : 0);
let touch;
let navigating = false;
let finishOpeningIntro = null;


const indiaClock = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const clockEl=document.querySelector('.local-clock');
function updateClock(){const now=new Date();clockEl.querySelector('.clock-value').textContent=indiaClock.format(now);clockEl.dateTime=now.toISOString();}
updateClock();setInterval(updateClock,10000);document.addEventListener('visibilitychange',updateClock);

function setCurtainWord() {
  const destination = turn?.destination || page;
  const name = destination === 'opening' ? 'ds' : destination;
  curtain.dataset.destination = destination;
  curtainWord.src = wordmarks.querySelector('[data-wordmark="' + name + '"][data-theme="' + root.dataset.theme + '"]').src;
}

// Respect the operating system. Time of day is a fallback only.
const schemeDark=matchMedia('(prefers-color-scheme: dark)');
const schemeLight=matchMedia('(prefers-color-scheme: light)');
function resolveTheme(){const hour=new Date().getHours();return schemeDark.matches?'dark':schemeLight.matches?'light':(hour>=19||hour<7?'dark':'light');}
function updateTheme(theme){
  root.dataset.theme=theme;root.style.colorScheme=theme;
  themeColor.content=getComputedStyle(root).getPropertyValue('--paper').trim();
  if(!curtain.hidden)setCurtainWord();
}
function syncSystemTheme(){updateTheme(resolveTheme());}
for(const query of [schemeDark,schemeLight])query.addEventListener('change',syncSystemTheme);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncSystemTheme();});
let themeChanging=false;

function cleanAddress() {
  if (!params.has('ds-turn') && !params.has('ds-theme') && !params.has('ds-focus')) return;
  const clean = new URL(location.href);
  clean.searchParams.delete('ds-turn');
  clean.searchParams.delete('ds-theme');
  clean.searchParams.delete('ds-focus');
  // File URLs can have an opaque origin, so address cleanup is best-effort.
  try { history.replaceState(history.state, '', clean); } catch {}
}

function previewRoute() {
  const [target, project] = location.hash.slice(1).split('/');
  return { destination: pageOrder.includes(target) ? target : 'opening', project };
}

function projectFrom(url) {
  return url.searchParams.get('project') || (preview ? url.hash.slice(1).split('/')[1] : undefined);
}

function linkPreviewPages(scope) {
  for (const link of scope.querySelectorAll('[data-page-link]')) {
    const project = projectFrom(new URL(link.href));
    link.href = '#' + link.dataset.pageLink + (project ? '/' + project : '');
  }
}

function showPreview(destination, project, focus) {
  masthead.classList.remove('is-away');
  if (page !== destination) {
    if (dialog?.open) dialog.close();
    page = destination;
    main.replaceChildren(previewPages.get(page).content.cloneNode(true));
    if (page === 'work') initWork(project);
    if (page === 'journal') initJournal();
    document.title = page === 'opening' ? 'Deepak Singh — Websites & Tools' : page[0].toUpperCase() + page.slice(1) + ' — Deepak Singh';
  } else if (page === 'work' && project) {
    selectRequestedProject(project);
  }
  for (const link of pageLinks) {
    if (link.dataset.pageLink === page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  
  linkPreviewPages(main);
  window.scrollTo(0, 0);
  if (focus) main.querySelector('h1').focus({ preventScroll: true });
}

function hideCurtain() {
  arrival?.cancel();
  arrival = undefined;
  root.classList.remove('page-arriving');
  curtain.hidden = true;
}

function directionTo(destination, origin = page) {
  return pageOrder.indexOf(destination) >= pageOrder.indexOf(origin) ? 1 : -1;
}

function renderArrival(direction) {
  if (motionPreference.matches || !curtain.animate) {
    hideCurtain();
    return;
  }
  setCurtainWord();
  curtain.hidden = false;
  root.classList.remove('page-arriving');
  const edge = direction > 0 ? 'inset(0 0 100% 0)' : 'inset(100% 0 0 0)';
  const animation = curtain.animate([
    { clipPath: 'inset(0)' }, { clipPath: 'inset(0)', offset: .16 }, { clipPath: edge },
  ], { duration: 420, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'both' });
  arrival = animation;
  animation.finished.then(() => { if (arrival === animation) hideCurtain(); }).catch(() => {});
}

function finishTurn() {
  const active = turn;
  if (!active) return;
  turn = undefined;
  if (preview) {
    active.animation?.cancel();
    const hash = '#' + active.destination + (active.project ? '/' + active.project : '');
    if (!active.fromHistory) { try { history.pushState(null, '', hash); } catch { /* Sandboxed previews can still change rooms. */ } }
    showPreview(active.destination, active.project, active.focus);
    armedAfter = performance.now() + 450;
    if (!motionPreference.matches && active.animation) renderArrival(active.direction);
    else hideCurtain();
    return;
  }
  const url = new URL(active.url);
  if (active.focus) url.searchParams.set('ds-focus', '1');
  if (!motionPreference.matches && active.animation) url.searchParams.set('ds-turn', page);
  navigating = true;
  location.assign(url.href);
  setTimeout(() => {
    active.animation?.cancel();
    navigating = false;
    if (!turn) hideCurtain();
  }, 3000);
}

function turnTo(destination, url, { focus = false, fromHistory = false, project = projectFrom(url) } = {}) {
  if (turn || navigating || themeChanging || dialog?.open) return;
  if (page === destination && !project) {window.scrollTo(0,0);return;}
  finishOpeningIntro?.();
  hideCurtain();
  const direction = directionTo(destination);
  masthead.classList.remove('is-away');
  turn = { destination, url, direction, focus, project, fromHistory };
  if (motionPreference.matches || !curtain.animate || page === destination) {
    finishTurn();
    return;
  }
  setCurtainWord();
  curtain.hidden = false;
  const edge = direction > 0 ? 'inset(100% 0 0 0)' : 'inset(0 0 100% 0)';
  const animation = curtain.animate([
    { clipPath: edge }, { clipPath: 'inset(0)', offset: .81 }, { clipPath: 'inset(0)' },
  ], { duration: 380, easing: 'cubic-bezier(.55,0,.25,1)', fill: 'both' });
  turn.animation = animation;
  animation.finished.then(finishTurn).catch(() => {});
}

function pageUrl(destination) {
  return new URL('/'+routeNames[destination], document.baseURI);
}

document.addEventListener('click', event => {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
  const link = event.target.closest('[data-page-link]');
  if (!link) return;
  event.preventDefault();
  if(dialog?.open)dialog.close();
  turnTo(link.dataset.pageLink, new URL(link.href), { focus: true });
});

function canTurn(direction) {
  const atBoundary = direction > 0 ? window.scrollY + innerHeight >= root.scrollHeight - 3 : window.scrollY <= 3;
  return atBoundary && !turn && !navigating && !dialog?.open && !root.classList.contains('ds-intro-pending');
}

function adjacent(direction) {
  return pageOrder[pageOrder.indexOf(page) + direction];
}

function isControl(target) {
  return target instanceof Element && Boolean(target.closest('input, textarea, select, [contenteditable], dialog'));
}

// V55: lock the dominant axis per gesture, never translate vertical scroll into carousel movement.
let gesture={axis:null,last:-Infinity,vertical:0,direction:0,turned:false};
function archiveGestureActive(){return page==='work'||page==='journal';}
function routeWheelAxis(e){
  const x=e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX, y=e.shiftKey&&!e.deltaX?0:e.deltaY;
  const now=performance.now();
  if(now-gesture.last>190)gesture={axis:null,last:now,vertical:0,direction:0,turned:false};
  gesture.last=now;
  if(gesture.axis==='x'&&Math.abs(y)>=100&&Math.abs(y)>Math.abs(x)*3){gesture.axis='y';gesture.vertical=0;gesture.direction=0;}
  if(!gesture.axis&&Math.max(Math.abs(x),Math.abs(y))>0){
    if(Math.abs(x)>Math.abs(y)*1.18)gesture.axis='x';
    else if(Math.abs(y)>Math.abs(x)*1.18)gesture.axis='y';
  }
  return {axis:gesture.axis,x,y};
}
window.addEventListener('wheel', event => {
  if(event.ctrlKey||event.metaKey||isControl(event.target))return;
  const now=performance.now(), active=archiveGestureActive();
  // Consume trailing momentum even after the next page has arrived.
  if(gesture.turned&&(now-gesture.last<=350||now<armedAfter||turn)){gesture.last=now;event.preventDefault();event.stopPropagation();return;}
  if(active){
    const {axis,y}=routeWheelAxis(event);
    if(axis==='x')return; // The room's own horizontal engine receives the gesture.
    if(axis!=='y')return;
    const delta=y*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1);
    const direction=Math.sign(delta), destination=adjacent(direction);
    const fromStage=event.target instanceof Element&&event.target.closest('.orbit-stage,.folio-stage');
    const mayTurn=canTurn(direction)||(fromStage&&!turn&&!navigating&&!dialog?.open&&!root.classList.contains('ds-intro-pending'));
    if(!direction||!destination||!mayTurn||now<armedAfter){gesture.vertical=0;return;}
    if(gesture.direction!==direction){gesture.vertical=0;gesture.direction=direction;}
    gesture.vertical+=Math.abs(delta);
    // Gentle scroll is not navigation; a deliberate vertical gesture at the page boundary is.
    event.preventDefault();event.stopPropagation();
    if(gesture.vertical>=94){gesture.turned=true;gesture.vertical=0;turnTo(destination,pageUrl(destination));}
    return;
  }
  if(event.defaultPrevented||Math.abs(event.deltaX)>=Math.abs(event.deltaY))return;
  const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1),direction=Math.sign(delta);
  if(now-lastWheel>180||Math.sign(wheelDistance)!==direction)wheelDistance=0;
  lastWheel=now;
  if(now<armedAfter){wheelDistance=0;return;}
  const destination=adjacent(direction);
  if(!destination||!canTurn(direction)){wheelDistance=0;return;}
  wheelDistance+=delta;
  if(Math.abs(wheelDistance)<68)return;
  event.preventDefault();wheelDistance=0;
  turnTo(destination,pageUrl(destination));
},{passive:false,capture:true});

let previousScrollY = window.scrollY;
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  const delta = y - previousScrollY;
  if (y <= 36 || delta < -4) masthead.classList.remove('is-away');
  else if (delta > 4 && !masthead.contains(document.activeElement)) masthead.classList.add('is-away');
  previousScrollY = y;
}, { passive: true });
masthead.addEventListener('focusin', () => masthead.classList.remove('is-away'));

window.addEventListener('touchstart', event => {
  if (event.touches.length !== 1 || isControl(event.target) || performance.now() < armedAfter) {
    touch = undefined;
    return;
  }
  touch = { y: event.touches[0].clientY, x: event.touches[0].clientX, atTop: window.scrollY <= 3,
    atBottom: window.scrollY + innerHeight >= root.scrollHeight - 3, fromStage: Boolean(event.target.closest?.('.orbit-stage,.folio-stage')) };
}, { passive: true });

window.addEventListener('touchend', event => {
  if (!touch || !event.changedTouches.length) return;
  const start = touch;
  touch = undefined;
  const end = event.changedTouches[0];
  const delta = start.y - end.clientY;
  if (Math.abs(delta) < (archiveGestureActive()?75:72) || Math.abs(delta) < Math.abs(start.x - end.clientX) * 1.5) return;
  const direction = Math.sign(delta);
  if (((direction > 0 ? start.atBottom : start.atTop) && canTurn(direction)) || (archiveGestureActive()&&start.fromStage&&!turn&&!navigating&&!dialog?.open)) {
    const destination = adjacent(direction);
    if (destination) turnTo(destination, pageUrl(destination));
  }
}, { passive: true });

window.addEventListener('touchcancel', () => { touch = undefined; }, { passive: true });
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !dialog?.open) {
    if (turn) finishTurn();
    else hideCurtain();
  }
  if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || isControl(event.target)) return;
  const direction = event.key === 'PageDown' ? 1 : event.key === 'PageUp' ? -1 : 0;
  const destination = direction ? adjacent(direction) : undefined;
  if (!destination || !canTurn(direction)) return;
  event.preventDefault();
  turnTo(destination, pageUrl(destination), { focus: true });
});

window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  navigating = false;
  turn?.animation?.cancel();
  turn = undefined;
  hideCurtain();
  armedAfter = performance.now() + 450;
  syncSystemTheme();
});

window.addEventListener('popstate', () => {
  if (!preview) return;
  const next = previewRoute();
  turn?.animation?.cancel();
  turn = undefined;
  if (dialog?.open) dialog.close();
  if (page === next.destination && !next.project) return;
  turnTo(next.destination, pageUrl(next.destination), { project: next.project, fromHistory: true });
});

motionPreference.addEventListener('change', event => {
  if (!event.matches) return;
  finishOpeningIntro?.();
  if (turn) finishTurn();
  else hideCurtain();
  if (dialog?.classList.contains('is-closing')) dialog.close();
});

const dialog = document.querySelector('#reading-layer');
const sheet = dialog?.querySelector('.sheet');
const layerContent = document.querySelector('#layer-content');
const layerClose = document.querySelector('#layer-close');

let layerTrigger = null;
let selectRequestedProject, syncProject;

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
      img.src = src; img.alt = nameText+' interface'; img.loading = 'eager'; img.draggable = false;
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
      if (e.visible !== true) { e.panel.style.visibility='visible'; e.panel.setAttribute('aria-hidden','false'); e.visible=true; }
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

// Journal reader and carousel, scoped to the Journal route.
function setJournalSwitchName(button,id,name){const full=document.createElement('span'),short=document.createElement('span');full.className='journal-name-full';full.textContent=name;short.className='journal-name-short';short.textContent=({signal:'Signal',garment:'Garment',kt:'KT',kumo:'Kumo'})[id]||name;button.setAttribute('aria-label',name);button.append(full,short);}
function buildJournalGallery(article,id){
 const raw=JSON.parse(document.getElementById('journal-visual-data').textContent)[id];
 const oldImages=[...article.querySelectorAll('img')];const items=raw.map(x=>({...x,src:x.src||oldImages[x.existing]?.getAttribute('src')})).filter(x=>x.src);
 const project=article.querySelector('.journal-source').textContent;article.classList.add('jv56');
 const make=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt!=null)el.textContent=txt;return el};
 const button=(txt,label)=>{const b=make('button','',txt);b.type='button';b.setAttribute('aria-label',label);return b};
 const head=make('header');const title=make('h2','',project);title.id='layer-heading';title.tabIndex=-1;const meta=make('div','jv56-meta');const link=make('a','','View case study');link.href='work.html#project='+id;link.dataset.pageLink='work';link.dataset.projectLink=id; // retain existing route behavior via original link if available
 const original=article.querySelector('.journal-cta a,.journal-prose a,[data-project-link]');if(original){for(const attr of original.attributes)link.setAttribute(attr.name,attr.value);link.textContent='View case study';link.removeAttribute('class');}else{link.removeAttribute('data-page-link');link.removeAttribute('data-project-link');link.href='#';link.addEventListener('click',e=>{e.preventDefault();const target=main.querySelector('.folio[data-folio="'+id+'"]');closeLayer();setTimeout(()=>{const workLink=document.querySelector('[data-page-link="work"]');workLink?.click();},350);});}
 meta.append(link);head.append(title,meta);
 const track=make('div','jv56-track');track.tabIndex=0;track.setAttribute('role','region');track.setAttribute('aria-label','Continuous visual contact sheet, scroll or drag to explore');
 const bottom=make('div','jv56-bottom');const range=make('input','jv56-range');range.type='range';range.min=0;range.max=items.length-1;range.step=1;range.value=0;range.setAttribute('aria-label','Gallery position');const output=make('output','','01 / '+String(items.length).padStart(2,'0'));bottom.append(make('span','','Drag or scroll to browse'),range,output);
 const viewer=make('div','jv56-viewer');viewer.hidden=true;viewer.setAttribute('role','group');viewer.setAttribute('aria-label','Full-size visual');const vt=make('div','jv56-view-top'),info=make('div'),vTitle=make('strong'),vKind=make('span');info.append(vTitle,vKind);const vc=button('×','Close image');vt.append(info,vc);const vi=make('div','jv56-view-image'),img=make('img');img.draggable=false;vi.append(img);const vf=make('div','jv56-view-foot');const prev=button('‹','Previous image'),next=button('›','Next image'),vr=range.cloneNode();vr.setAttribute('aria-label','Image position');const vo=make('output');vf.append(prev,vr,vo,next);viewer.append(vt,vi,vf);
 const gallery=make('div','jv57-gallery');gallery.append(head,track,bottom,viewer);
 const noteData={"signal": {"title": "A clearer way to follow the news.", "paragraphs": ["I started The Signal for myself, after struggling to follow cybersecurity incidents across different publications. The idea was to make one place where I could find relevant stories, read a short summary and then explore the original reporting.", "I prioritised clear typography, simple language and a reading experience without ads. Diagrams and flowcharts give difficult topics context without decorative imagery. Source access and API usage were practical constraints throughout development. The project is still evolving."]}, "garment": {"title": "From a landing page to a catalogue.", "paragraphs": ["The original brief was a landing page for an apparel manufacturer. As the scope developed, it became important to let buyers explore the collection and inspect individual products rather than simply learn about the company.", "I kept category filters close to the clothing and gave each piece a page of its own. I explored two ways to continue from there. A buyer could use the cart, or ask about prices for a larger order."]}, "kt": {"title": "Let the photographs tell the story.", "paragraphs": ["I wanted the website to help couples understand the studio through its photographs and films, rather than a handful of selected images. The Memory Wall became a visual introduction, followed by individual wedding stories and a separate film experience.", "I refined the wall around the KT identity, grouping monochrome photographs near the centre and warmer images around them. Gallery revisions focused on visible faces, original image proportions, event grouping and avoiding empty spaces. The typography and interface were kept quiet so the photography could carry the colour and emotion."]}, "kumo": {"title": "Start with the food.", "paragraphs": ["The project explored a digital storefront for a Japanese cloud-kitchen concept. I wanted the first screen to establish the food and give visitors a clear route into the menu, rather than crowding the introduction with ordering details.", "The dark visual direction, large food imagery and red menu action support that idea. The supplied implementation separates menu discovery from cart, checkout and administration. These are the interface decisions documented in the archive; live ordering and payment outcomes have not been verified."]}}[id];
 const note=make('section','jv57-note');note.setAttribute('aria-label','Project process note');
 const noteInner=make('div','jv57-note-inner');noteInner.append(make('div','jv57-note-label','Process notes'),make('h3','',noteData.title));
 noteData.paragraphs.forEach(p=>noteInner.append(make('p','',p)));note.append(noteInner);
 const jump=button('Process notes','Read process notes');jump.className='jv57-note-jump';meta.insertBefore(jump,link);jump.addEventListener('click',()=>note.scrollIntoView({behavior:motionPreference.matches?'instant':'smooth',block:'start'}));
 article.replaceChildren(gallery,note);
 let current=0,lastTile=null,drag=null,suppress=false,cycleWidth=0,centers=[],touchStart=null,manualUntil=0;
 const mod=(n,m)=>((n%m)+m)%m;const format=i=>String(i+1).padStart(2,'0')+' / '+String(items.length).padStart(2,'0');
 const group=[];for(let i=0;i<items.length;){const one=items[i].ratio<.85||i===items.length-1;group.push(one?[i++]:[i++,i++]);}
 function tile(i,copy){const data=items[i],b=make('button','jv56-tile');b.type='button';b.dataset.visualIndex=i;b.tabIndex=copy===2?0:-1;b.setAttribute('aria-label',data.title+' — '+data.kind);const frame=make('span','jv56-frame');const image=make('img');image.src=data.src;image.alt=data.title;image.draggable=false;frame.append(image);const tag=make('span','jv56-tag');tag.append(make('span','',data.kind),make('span','',String(i+1).padStart(2,'0')));b.append(frame,tag);b.addEventListener('click',()=>{if(suppress)return;lastTile=b;show(i);});return b;}
 for(let copy=0;copy<5;copy++){const cyc=make('div','jv56-cycle');if(copy!==2)cyc.setAttribute('aria-hidden','true');group.forEach(ids=>{const c=make('div','jv56-column'+(ids.length===1?' single':''));c.dataset.indices=ids.join(',');ids.forEach(i=>c.append(tile(i,copy)));cyc.append(c)});track.append(cyc);}
 function update(i){current=mod(i,items.length);range.value=current;output.textContent=format(current)}
 function measure(reset=false){if(!track.isConnected||!track.clientHeight)return;const h=track.clientHeight-parseFloat(getComputedStyle(track).paddingTop)-parseFloat(getComputedStyle(track).paddingBottom);const mobile=track.clientWidth<761;const old=cycleWidth,offset=old?mod(track.scrollLeft-2*old,old)/old:0;for(const c of track.querySelectorAll('.jv56-column')){const ids=c.dataset.indices.split(',').map(Number),r=Math.max(...ids.map(i=>items[i].ratio));const w=mobile?Math.min(440,track.clientWidth*.8):Math.min(590,Math.max(track.clientWidth*.32,Math.min(track.clientWidth*.44,h*.86)));c.style.setProperty('--col-width',Math.round(w)+'px');}cycleWidth=track.children[2].offsetLeft-track.children[1].offsetLeft;centers=[...track.children[2].children].flatMap(c=>c.dataset.indices.split(',').map(i=>({i:+i,x:c.offsetLeft-track.children[2].offsetLeft+c.offsetWidth/2})));if(cycleWidth)track.scrollLeft=2*cycleWidth+(reset?centers[0].x-track.clientWidth/2:offset*cycleWidth);}
 function scrollToItem(i){if(!cycleWidth)return;const p=centers.find(c=>c.i===i);if(!p)return;manualUntil=performance.now()+120;track.scrollLeft=2*cycleWidth+p.x-track.clientWidth/2;update(i);}
 track.addEventListener('scroll',()=>{if(!cycleWidth)return;let x=track.scrollLeft;if(x<cycleWidth*1.5){track.scrollLeft=x+cycleWidth;x+=cycleWidth;}else if(x>=cycleWidth*2.5){track.scrollLeft=x-cycleWidth;x-=cycleWidth;}const pos=mod(x+track.clientWidth/2-2*cycleWidth,cycleWidth);const nearest=centers.reduce((a,b)=>Math.abs(b.x-pos)<Math.abs(a.x-pos)?b:a,centers[0]);if(nearest&&performance.now()>manualUntil)update(nearest.i);},{passive:true});
 track.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)return;e.stopPropagation();const x=e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX,y=e.shiftKey&&!e.deltaX?0:e.deltaY;if(Math.abs(x)<=Math.abs(y))return;e.preventDefault();track.scrollLeft+=x*(e.deltaMode===1?16:e.deltaMode===2?track.clientWidth:1);},{passive:false});
 track.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,last:e.clientX,moved:false};suppress=false;});track.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;if(!drag.moved&&Math.abs(e.clientX-drag.x)>5){drag.moved=true;track.setPointerCapture(e.pointerId);track.classList.add('dragging');}if(drag.moved){track.scrollLeft+=drag.last-e.clientX;drag.last=e.clientX;}});function stop(e){if(!drag)return;suppress=drag.moved;drag=null;track.classList.remove('dragging');if(track.hasPointerCapture(e.pointerId))track.releasePointerCapture(e.pointerId);setTimeout(()=>suppress=false,100)}track.addEventListener('pointerup',stop);track.addEventListener('pointercancel',stop);track.addEventListener('pointerleave',e=>{if(drag&&!drag.moved)stop(e)});
 track.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();const d=e.key==='ArrowRight'?1:-1;track.scrollLeft+=d*track.clientWidth*.5;}});range.addEventListener('input',()=>scrollToItem(+range.value));range.addEventListener('keydown',e=>e.stopPropagation());
 let active=0;function show(i){active=mod(i,items.length);const x=items[active];img.src=x.src;img.alt=x.title;vTitle.textContent=x.title;vKind.textContent=x.kind;vr.value=active;vo.textContent=format(active);viewer.hidden=false;layerContent.scrollTop=0;layerContent.classList.add('jv57-viewing');note.inert=true;track.inert=true;bottom.inert=true;head.inert=true;vc.focus({preventScroll:true});}function hide(){viewer.hidden=true;layerContent.classList.remove('jv57-viewing');note.inert=false;track.inert=false;bottom.inert=false;head.inert=false;scrollToItem(active);(lastTile||track).focus({preventScroll:true});}
 vc.addEventListener('click',hide);prev.addEventListener('click',()=>show(active-1));next.addEventListener('click',()=>show(active+1));vr.addEventListener('input',()=>{active=+vr.value;const x=items[active];img.src=x.src;img.alt=x.title;vTitle.textContent=x.title;vKind.textContent=x.kind;vo.textContent=format(active)});viewer.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hide();}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.stopPropagation();if(e.target!==vr){e.preventDefault();show(active+(e.key==='ArrowRight'?1:-1));}}});vi.addEventListener('pointerdown',e=>{touchStart=e.clientX;vi.setPointerCapture(e.pointerId)});vi.addEventListener('pointerup',e=>{if(touchStart!=null&&Math.abs(e.clientX-touchStart)>35)show(active+(e.clientX<touchStart?1:-1));touchStart=null;});
 const syncHeight=()=>{const h=layerContent.clientHeight;if(h>0&&gallery.style.getPropertyValue('--jv57-height')!==h+'px')gallery.style.setProperty('--jv57-height',h+'px');};const ro=new ResizeObserver(()=>{syncHeight();measure();});ro.observe(track);ro.observe(layerContent);const mo=new MutationObserver(()=>{if(!article.isConnected){ro.disconnect();mo.disconnect();}});mo.observe(layerContent,{childList:true});requestAnimationFrame(()=>{syncHeight();measure(true);});
}

let journalReaderState=null;
let journalSelectNote=null;
function openJournalNote(id, trigger, preserveTrigger=false){
 const room=main.querySelector('.journal-v44');if(!room)return;
 const keys=[...room.querySelectorAll('.folio[data-folio]')].map(el=>el.dataset.folio);
 const template=room.querySelector('#note-'+id);if(!template||!keys.includes(id))return;
 if(dialog.open&&!dialog.classList.contains('journal-open'))return;
 if(!preserveTrigger)layerTrigger=trigger;
 journalSelectNote?.(id);
 if(preserveTrigger&&trigger?.matches('.folio'))layerTrigger=room.querySelector('.folio[data-folio="'+id+'"]');
 else if(preserveTrigger&&trigger?.matches('.folio-index-row'))layerTrigger=room.querySelector('.folio-index-row[data-journal-note="'+id+'"]');
 else if(preserveTrigger&&trigger?.matches('[data-note-switch]'))layerTrigger=room.querySelector('[data-note-switch="'+id+'"]');
 layerContent.classList.remove('jv57-viewing');layerContent.replaceChildren(template.content.cloneNode(true));
 const article=layerContent.querySelector('.journal-reader');
 buildJournalGallery(article,id);
 const label=dialog.querySelector('.cs-reader-label');label.textContent='Journal';
 dialog.classList.add('journal-open');
 const bar=dialog.querySelector('.sheet-bar');bar.querySelector('.journal-note-nav')?.remove();bar.querySelector('.journal-progress')?.remove();
 const i=keys.indexOf(id);
 const nav=document.createElement('div');nav.className='journal-note-nav';nav.setAttribute('aria-label','Journal navigation');
 const progress=document.createElement('div');progress.className='journal-progress';progress.setAttribute('aria-hidden','true');
 const count=document.createElement('span');count.className='journal-note-position';count.textContent=(i+1)+' / '+keys.length;
 const footer=document.createElement('nav');footer.className='journal-note-next';footer.setAttribute('aria-label','Continue reading');
 function makeButton(step, bottom){const b=document.createElement('button');b.type='button';const target=keys[i+step];b.disabled=!target;const text=step<0?'Previous':'Next';b.textContent=text;if(bottom&&target){const title=document.createElement('strong');title.textContent=room.querySelector('#note-'+target).content.querySelector('h2').textContent;b.append(title);}b.addEventListener('click',()=>openJournalNote(target,trigger,true));return b;}
 const strip=document.createElement('div');strip.className='journal-switch-strip';
 keys.forEach(key=>{const b=document.createElement('button');b.type='button';setJournalSwitchName(b,key,room.querySelector('#note-'+key).content.querySelector('.journal-source').textContent);b.title=room.querySelector('#note-'+key).content.querySelector('h2').textContent;b.setAttribute('aria-current',key===id?'true':'false');b.addEventListener('click',()=>openJournalNote(key,trigger,true));strip.append(b);});
 const prev=makeButton(-1,false), next=makeButton(1,false);prev.textContent='‹';next.textContent='›';prev.setAttribute('aria-label','Previous article');next.setAttribute('aria-label','Next article');nav.append(prev,strip,next);bar.insertBefore(nav,layerClose);bar.append(progress);
 requestAnimationFrame(()=>{const current=strip.querySelector('[aria-current=true]');if(current)strip.scrollLeft=Math.max(0,current.offsetLeft-strip.offsetLeft-(strip.clientWidth-current.offsetWidth)/2);});
 journalReaderState={keys,i,progress,trigger};
 if(preview)linkPreviewPages(layerContent);
 if(!dialog.open){dialog.classList.remove('is-closing');dialog.showModal();}
 sheet.scrollTop=0;layerContent.scrollTop=0;article.querySelector('h2').focus({preventScroll:true});
 updateJournalProgress();
}
function updateJournalProgress(){if(!journalReaderState||!dialog.classList.contains('journal-open'))return;const max=layerContent.scrollHeight-layerContent.clientHeight;journalReaderState.progress.style.transform='scaleX('+(max>0?Math.min(1,layerContent.scrollTop/max):0)+')';}
layerContent.addEventListener('scroll',updateJournalProgress,{passive:true});
window.addEventListener('resize',updateJournalProgress,{passive:true});
dialog.addEventListener('keydown',e=>{if(e.defaultPrevented||!journalReaderState||!dialog.classList.contains('journal-open')||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;const {keys,i,trigger}=journalReaderState;const next=keys[i+(e.key==='ArrowRight'?1:-1)];if(next){e.preventDefault();openJournalNote(next,trigger,true);}});
dialog.addEventListener('close',()=>{if(dialog.open)return;journalReaderState=null;layerContent.classList.remove('jv57-viewing');dialog.classList.remove('journal-open');dialog.querySelector('.journal-note-nav')?.remove();dialog.querySelector('.journal-progress')?.remove();});
document.addEventListener('click',event=>{const note=event.target.closest('[data-journal-note]');if(!note||dialog.open)return;event.preventDefault();openJournalNote(note.dataset.journalNote,note);});

function initJournal(){
 const room=main.querySelector('.journal-v44');if(!room||room.dataset.ready)return;room.dataset.ready='true';
 const stage=room.querySelector('.folio-stage'), covers=[...stage.querySelectorAll('[data-folio]')], count=covers.length;
 const read=room.querySelector('.folio-read'), counter=room.querySelector('.folio-count'), browse=room.querySelector('.folio-browse'), index=room.querySelector('.folio-index'), byline=room.querySelector('.folio-byline');
 const modeButtons=[...room.querySelectorAll('[data-folio-mode]')], rows=[...index.querySelectorAll('[data-journal-note]')];
 const roman=['i','ii','iii','iv'];
 const entries=covers.map((c,i)=>{const note=room.querySelector('#note-'+c.dataset.folio).content;const source=note.querySelector('.journal-source').textContent,deck=note.querySelector('.journal-reader-deck').textContent;const row=rows[i];const thumb=document.createElement('span');thumb.className='folio-index-thumb folio-index-illustration '+c.className.split(' ').find(x=>x.startsWith('folio-')&&x!=='folio-art');const art=c.querySelector('.folio-art').cloneNode(true);thumb.append(art);const copy=document.createElement('span');copy.className='folio-index-copy';copy.append(row.querySelector('.folio-index-title'));row.querySelector('.folio-index-no').textContent=roman[i];row.insertBefore(thumb,row.querySelector('.folio-index-source'));row.insertBefore(copy,row.querySelector('.folio-index-source'));c.querySelector('.folio-top span:last-child').textContent=roman[i];return {c,row,source,deck,id:c.dataset.folio};});
 const sourceLabel=document.createElement('strong'), deckLabel=document.createElement('span');byline.replaceChildren(sourceLabel,deckLabel);


 let wheelStart=0,selected=-1,pos=0,target=0,width=stage.clientWidth,drag=null,raf=0,settle=null,suppress=false,wheelActive=false,wheelTimer=0,mode='browse';
 const mod=n=>((n%count)+count)%count;const distance=n=>mod(n+count/2)-count/2;
 function caption(){const i=mod(Math.round(pos));if(i===selected)return;selected=i;const e=entries[i];counter.textContent=String(i+1).padStart(2,'0')+' / '+String(count).padStart(2,'0');read.dataset.journalNote=e.id;sourceLabel.textContent=e.source;deckLabel.textContent=({signal:'Making the age of a news story clear.',garment:'Helping buyers compare products before an enquiry.',kt:'How the Memory Wall leads into individual stories.',kumo:'Putting the menu before the order.'})[e.id];entries.forEach((a,j)=>{a.c.setAttribute('aria-current',String(i===j));a.c.tabIndex=i===j?0:-1;a.row.setAttribute('aria-current',String(i===j));});}
 function draw(){if(!width)return;const mobile=width<761,step=width*(mobile?.715:.526);covers.forEach((c,i)=>{const d=distance(i-pos),a=Math.abs(d),scale=1-Math.min(a,2)*.22;c.style.transform=`translate(-50%,-50%) translate3d(${d*step}px,0px,0) scale(${scale})`;c.style.opacity=a>1.65?'0':String(1-Math.min(a,1.5)*.42);c.style.zIndex=String(20-Math.round(a*8));c.style.pointerEvents=a>1.65?'none':'auto';c.setAttribute('aria-hidden',String(a>1.65));});caption();}
 function paint(){if(!raf)raf=requestAnimationFrame(tick);}
 function tick(now){raf=0;if(!room.isConnected||mode!=='browse')return;if(drag?.moved)pos=target;else if(wheelActive){pos=motionPreference.matches?target:pos+(target-pos)*.36;if(Math.abs(pos-target)>.002)paint();else pos=target;}else if(settle){const t=Math.min(1,(now-settle.start)/settle.duration);pos=settle.from+(target-settle.from)*(1-Math.pow(1-t,3));if(t<1)paint();else{pos=target;settle=null;}}else pos=target;draw();if(!drag&&!wheelActive&&!settle&&Math.abs(pos)>count*20){pos=mod(pos);target=pos;}}
 function go(n){clearTimeout(wheelTimer);wheelActive=false;target=Math.round(n);if(motionPreference.matches){settle=null;pos=target;draw();return;}settle={from:pos,start:performance.now(),duration:Math.min(260,120+Math.abs(target-pos)*95)};paint();}
 function selectId(id){const i=entries.findIndex(e=>e.id===id);if(i<0)return;clearTimeout(wheelTimer);wheelActive=false;settle=null;pos=target=i;caption();if(mode==='browse')draw();}
 journalSelectNote=selectId;
 function setMode(value){clearTimeout(wheelTimer);wheelActive=false;settle=null;pos=target=Math.round(pos);mode=value;browse.hidden=value!=='browse';index.hidden=value!=='index';modeButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.folioMode===value)));if(value==='browse'){width=stage.clientWidth;draw();}else caption();}
 modeButtons.forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.folioMode)));
 covers.forEach((c,i)=>c.addEventListener('click',e=>{if(suppress&&e.detail!==0||drag?.moved)return;if(i!==selected){go(Math.round(pos)+distance(i-Math.round(pos)));return;}openJournalNote(entries[i].id,c);}));
 stage.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();if(!e.repeat)go(Math.round(target)+(e.key==='ArrowRight'?1:-1));stage.focus({preventScroll:true});}});
 function browseWheel(e){if(e.ctrlKey||e.metaKey||dialog.open||drag||mode!=='browse')return;if(gesture.axis!=='x')return;const delta=(e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX)*(e.deltaMode===1?16:e.deltaMode===2?stage.clientWidth:1);if(!delta)return;e.preventDefault();e.stopPropagation();if(!wheelActive){wheelStart=Math.round(pos);target=pos;settle=null;wheelActive=true;}const travel=Math.max(145,Math.min(width*.22,280));target=Math.max(wheelStart-1,Math.min(wheelStart+1,target+delta/Math.min(195,travel)));paint();clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>go(Math.round(target)),125);}
 stage.addEventListener('wheel',browseWheel,{passive:false});room.addEventListener('wheel',e=>{if(!stage.contains(e.target)&&gesture.axis==='x')browseWheel(e);},{passive:false});
 stage.addEventListener('dragstart',e=>e.preventDefault());
 stage.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0||dialog.open||drag)return;clearTimeout(wheelTimer);wheelActive=false;settle=null;target=pos;suppress=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,origin:Math.round(pos),start:pos,dx:0,moved:false};});
 function move(e){if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved){if(Math.abs(dx)<7||Math.abs(dx)<Math.abs(dy)*1.2)return;drag.moved=true;try{stage.setPointerCapture(e.pointerId);}catch{}stage.classList.add('is-dragging');}drag.dx=dx;const travel=Math.max(110,Math.min(width*.23,280));target=Math.max(drag.origin-1,Math.min(drag.origin+1,drag.start-dx/travel));paint();}
 function end(e,cancel=false){if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;if(d.moved){suppress=true;stage.classList.remove('is-dragging');const step=!cancel&&Math.abs(d.dx)>=Math.max(26,Math.min(64,width*.07))?-Math.sign(d.dx):0;go(d.origin+step);}else if(Math.abs(pos-Math.round(pos))>.01)go(Math.round(pos));if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId);}
 const up=e=>end(e),cancel=e=>end(e,true);window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',cancel);stage.addEventListener('lostpointercapture',e=>{if(e.target===stage)cancel(e);});
 stage.addEventListener('click',e=>{if(suppress&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();suppress=false;}},true);
 const ro=new ResizeObserver(()=>{if(mode==='browse'){width=stage.clientWidth;draw();}});ro.observe(stage);const mo=new MutationObserver(()=>{if(!room.isConnected){ro.disconnect();mo.disconnect();clearTimeout(wheelTimer);cancelAnimationFrame(raf);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',cancel);if(journalSelectNote===selectId)journalSelectNote=null;}});mo.observe(main,{childList:true});draw();
}

// Case-study reader: one focused screen, accessible thumbnail controls, and full-size evidence.

// Approved Sequence / WordCap reader, isolated from the original portfolio CSS.
async function openSequenceReader(id){
 const payload=await fetch('/assets/cases.json').then(r=>{if(!r.ok)throw new Error('Case study unavailable');return r.json()});
 const template=document.getElementById('layer-'+id);if(!template||!payload.articles[id])return;syncProject?.(id);
 const original=template.content;
 const pics=[...original.querySelectorAll('.cs-thumb[data-src]')].map(b=>({title:b.dataset.title,src:b.dataset.src,kind:'Archived project capture',caption:b.dataset.caption||''}));
 if(!pics.length){const im=original.querySelector('.cs-main-image img[src]');if(im&&im.getAttribute('src'))pics.push({title:im.alt||'Project screen',src:im.getAttribute('src'),kind:'Archived project capture'});}
 for(const im of original.querySelectorAll('.cs-foundation-screens img[src]')){const src=im.getAttribute('src');if(src&&!pics.some(p=>p.src===src))pics.push({title:im.alt||'Interface detail',src,kind:'Archived project capture'});}
 if(!pics.length){const im=original.querySelector('img[src]')||main.querySelector('.orbit-panel[data-project="'+id+'"] img');if(im)pics.push({title:im.alt||'Project overview',src:im.getAttribute('src'),kind:'Project screen'});}
 const logo=masthead.querySelector(root.dataset.theme==='dark'?'.nav-dark':'.nav-paper').src;
 const fonts=[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules].filter(r=>r.type===CSSRule.FONT_FACE_RULE).map(r=>r.cssText)}catch{return []}}).join('\n');
 const demoURL=({pixel:'/tools/pixel.html',depths:'/tools/depths.html'})[id]||null;
 const packet=JSON.stringify({id,demo:demoURL,keys:payload.keys,names:payload.names,pics,logo}).replace(/</g,'\\u003c');
 const frame=document.createElement('iframe');frame.title=payload.names[payload.keys.indexOf(id)]+' case study';
 frame.srcdoc='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+fonts+'\n'+payload.css+'body.d{--bg:#f5f3ed;--ink:#191919;--muted:#53545b;--line:#d0cdc5}body.d.dark{--bg:#101115;--ink:#f4f1e9;--muted:#c1c1c9;--line:#3b3c44;--plate:#181a21}.dark .proof-card .proof-image,.dark .actual-stage{background:var(--plate)!important}.dark .nav,.dark .project-track{background:var(--bg)}.dark .nav .ds img{filter:none}.dark .nav .clock,.dark .nav .work-return,.dark .project-tab[aria-current=page]{color:var(--ink)}.dark .project-tab{color:var(--muted)}.proof-card:only-child{flex-basis:100%}.proof-rail:has(.proof-card:only-child)+.proof-foot{display:none}.project-facts a{color:inherit}.d .context-opening h1{overflow-wrap:anywhere}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto!important}*{transition:none!important;animation:none!important}}</style></head><body class="d '+root.dataset.theme+'">'+payload.nav+'<main>'+payload.articles[id]+'<footer class="reader-bottom"><button class="reader-return">Back to Work</button><button class="reader-next">Next project</button></footer></main><div class="notice"></div>'+payload.viewer+'<script type="application/json" id="reader-packet">'+packet+'</scr'+'ipt><script>'+payload.js+'</scr'+'ipt></body></html>';
 dialog.classList.add('sequence-reader');layerContent.replaceChildren(frame);
 if(!dialog.open){dialog.classList.remove('is-closing');dialog.showModal();}frame.focus();
}
window.addEventListener('message',event=>{const frame=layerContent.querySelector('iframe');if(!frame||event.source!==frame.contentWindow||!event.data?.dsReader)return;if(event.data.action==='close')closeLayer();else if(event.data.action==='switch'&&typeof event.data.id==='string')openSequenceReader(event.data.id);});

function initCaseReader(){
  const article=layerContent.querySelector('.case-v46');if(!article)return;
  const label=dialog.querySelector('.cs-reader-label');if(label)label.textContent=article.querySelector('#layer-heading').textContent;
  const gallery=article.querySelector('.cs-gallery'), box=article.querySelector('.cs-lightbox');
  const thumbs=gallery?[...gallery.querySelectorAll('.cs-thumb')]:[];let active=0;
  const mainButton=gallery?.querySelector('.cs-main-image');
  function select(index){if(!thumbs.length)return;active=(index+thumbs.length)%thumbs.length;const t=thumbs[active];
    const img=mainButton.querySelector('img');img.src=t.dataset.src;img.alt=t.dataset.title;
    mainButton.setAttribute('aria-label','Enlarge '+t.dataset.title);
    gallery.querySelector('.cs-screen-title').textContent=t.dataset.title;
    gallery.querySelector('.cs-screen-caption').textContent=t.dataset.caption;
    gallery.querySelector('.cs-screen-number').textContent=String(active+1).padStart(2,'0')+' / '+String(thumbs.length).padStart(2,'0');
    thumbs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)));
  }
  thumbs.forEach((t,i)=>t.addEventListener('click',()=>select(i)));
  gallery?.querySelector('.cs-slide-prev')?.addEventListener('click',()=>select(active-1));
  gallery?.querySelector('.cs-slide-next')?.addEventListener('click',()=>select(active+1));
  gallery?.addEventListener('keydown',event=>{if(!thumbs.length)return;if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();select(active+(event.key==='ArrowRight'?1:-1));}});
  let previousFocus=null;
  function zoom(img,caption){if(!img||box.open)return;previousFocus=document.activeElement;box.querySelector('img').src=img.src;box.querySelector('img').alt=img.alt;box.querySelector('.cs-lightbox-title').textContent=img.alt;box.querySelector('.cs-lightbox-caption').textContent=caption||'';box.showModal();box.querySelector('button').focus();}
  article.querySelectorAll('.cs-zoom-source').forEach(b=>b.addEventListener('click',()=>zoom(b.querySelector('img'),b.closest('figure')?.querySelector('figcaption')?.textContent||gallery?.querySelector('.cs-screen-caption')?.textContent)));
  gallery?.querySelector('.cs-gallery-full')?.addEventListener('click',()=>zoom(mainButton.querySelector('img'),gallery.querySelector('.cs-screen-caption').textContent));
  box.querySelector('button').addEventListener('click',()=>box.close());
  box.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();box.close();});
  box.addEventListener('close',()=>previousFocus?.focus({preventScroll:true}));
  article.querySelectorAll('[data-chapter]').forEach(b=>b.addEventListener('click',()=>{
    const section=article.querySelector('#'+b.dataset.chapter);if(!section)return;
    const top=section.getBoundingClientRect().top-sheet.getBoundingClientRect().top+sheet.scrollTop-74;
    sheet.scrollTo({top,behavior:motionPreference.matches?'instant':'smooth'});
  }));
}

function closeLayer() {
  if (dialog.classList.contains('is-closing')) return;
  if (motionPreference.matches) {
    dialog.close();
    return;
  }
  dialog.classList.add('is-closing');
  const [animation] = sheet.getAnimations();
  if (animation) animation.finished.then(() => {
    if (dialog.classList.contains('is-closing')) dialog.close();
  }).catch(() => {});
  else dialog.close();
}

layerClose?.addEventListener('click', closeLayer);
dialog?.addEventListener('cancel', event => {
  if(event.target!==dialog)return;
  event.preventDefault();
  closeLayer();
});
dialog?.addEventListener('click', event => {
  if (event.target === dialog) closeLayer();
});
dialog?.addEventListener('close', (event) => {
  if(event.target!==dialog||dialog.open)return;
  if(dialog.classList.contains('sequence-reader')&&location.hash.startsWith('#work/')){try{history.replaceState(null,'','#work')}catch{}}
  dialog.classList.remove('sequence-reader');
  layerContent.replaceChildren();
  dialog.classList.remove('is-closing');
  layerTrigger?.focus({ preventScroll: true });
  layerTrigger = null;
});
function playOpeningIntro() {
  const openingIntro = document.querySelector('.ds-intro');
  const dsArt = main.querySelector('#ds-art');
  if (!dsArt || !openingIntro || !root.classList.contains('ds-intro-pending')) return;
  const openingVideo = openingIntro.querySelector('video');

  const animations = [];
  const stop = () => {
    root.classList.remove('ds-intro-pending', 'ds-intro-center');
    for (const animation of animations) animation.cancel();
    openingVideo.pause();
    window.clearTimeout(failsafe);
    window.removeEventListener('resize', stop);
    window.removeEventListener('keydown', skip);
    finishOpeningIntro = null;
  };
  const skip = event => {
    if (event.key === 'Escape' || event.key === 'Tab') stop();
  };
  const failsafe = window.setTimeout(stop, 2250);
  finishOpeningIntro = stop;

  if (motionPreference.matches || !dsArt.animate) {
    stop();
    return;
  }

  const center = dsArt.getBoundingClientRect();
  root.classList.remove('ds-intro-center');
  const dock = dsArt.getBoundingClientRect();
  if (!dock.width || !center.width) {
    stop();
    return;
  }

  const x = center.left + center.width / 2 - dock.left - dock.width / 2;
  const y = center.top + center.height / 2 - dock.top - dock.height / 2;
  const scale = center.width / dock.width;
  const centered = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
  const animate = (node, frames, duration, delay = 0, easing = 'ease-out') => {
    const animation = node.animate(frames, { duration, delay, easing, fill: 'both' });
    animations.push(animation);
    return animation;
  };

  try {
    sessionStorage.setItem('ds-intro-v37', 'true');
  } catch {
    // A fresh page can still animate when session storage is disabled.
  }

  window.addEventListener('resize', stop);
  window.addEventListener('keydown', skip);
  openingVideo.play().catch(() => {});

  animate(dsArt, [
    { transform: centered, offset: 0 },
    { transform: centered, offset: .32, easing: 'cubic-bezier(.71,0,.22,1)' },
    { transform: 'translate(0,0) scale(1)', offset: 1 },
  ], 1510);
  animate(openingIntro, [{ opacity: 1 }, { opacity: 0 }], 770, 570, 'cubic-bezier(.55,0,.3,1)');
  animate(dsArt.querySelector('.ds-projects'), [{ opacity: 0 }, { opacity: 1 }], 260, 830);
  animate(dsArt.querySelector('.ds-seam'), [{ opacity: 1 }, { opacity: .46 }], 510, 885);
  for (const [index, tile] of [...dsArt.querySelectorAll('.ds-tile')].entries()) {
    animate(tile, [
      { opacity: 0, transform: 'translateY(38px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ], 360, 865 + index * 65, 'cubic-bezier(.22,1,.36,1)');
  }

  Promise.all(animations.map(animation => animation.finished)).then(stop).catch(() => {});
}


syncSystemTheme();
if (preview) {
  linkPreviewPages(masthead);
  const first = previewRoute();
  if (first.destination !== 'opening') {
    root.classList.remove('ds-intro-pending', 'ds-intro-center');
  }
  showPreview(first.destination, first.project, false);
  if (page === 'journal') initJournal();
} else {
  if (page === 'work') initWork(params.get('project'));
  if (page === 'journal') initJournal();
  if (params.has('ds-focus')) main.querySelector('h1').focus({ preventScroll: true });
  if (fromPage) renderArrival(directionTo(page, fromPage));
  cleanAddress();
}
if (page === 'opening') {
  const oldPage = location.hash.slice(1);
  const legacy = oldPage === 'approach' ? 'about' : oldPage;
  if (!preview && legacy !== 'opening' && pageOrder.includes(legacy)) {
    const url = pageUrl(legacy);
      location.replace(url.href);
  } else playOpeningIntro();
}

