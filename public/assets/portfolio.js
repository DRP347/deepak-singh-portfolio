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

  if (motionPreference.matches || !dsArt.animate || navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType || '')) {
    stop();
    return;
  }

  const vw = document.documentElement.clientWidth, vh = innerHeight;
  const introWidth = vw <= 760 ? Math.min(.68*vw,.45*vh,420) : Math.min(.44*vw,.61*vh,510);
  const center = {left:(vw-introWidth)/2, top:(vh-introWidth)/2, width:introWidth,height:introWidth};
  root.classList.remove('ds-intro-center');
  const dock = dsArt.getBoundingClientRect();
  if (!dock.width || !center.width) {
    stop();
    return;
  }

  const x = center.left + center.width / 2 - dock.left - dock.width / 2;
  const y = center.top + center.height / 2 - dock.top - dock.height / 2;

  const scale = center.width / dock.width;
  const z = Number(getComputedStyle(dsArt.closest(".room")).zoom)||1;
  const centered = 'translate(' + x/z + 'px,' + y/z + 'px) scale(' + scale + ')';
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
  ], 1190);
  animate(openingIntro, [{ opacity: 1 }, { opacity: 0 }], 610, 420, 'cubic-bezier(.55,0,.3,1)');
  animate(dsArt.querySelector('.ds-projects'), [{ opacity: 0 }, { opacity: 1 }], 230, 635);
  animate(dsArt.querySelector('.ds-seam'), [{ opacity: 1 }, { opacity: .46 }], 410, 680);
  for (const [index, tile] of [...dsArt.querySelectorAll('.ds-tile')].entries()) {
    animate(tile, [
      { opacity: 0, transform: 'translateY(38px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ], 315, 640 + index * 46, 'cubic-bezier(.22,1,.36,1)');
  }

  Promise.all(animations.map(animation => animation.finished)).then(stop).catch(() => {});
}


syncSystemTheme();
if (params.has('ds-focus')) main.querySelector('h1')?.focus({preventScroll:true});
if (fromPage) renderArrival(directionTo(page, fromPage));
cleanAddress();
if (page === 'opening') {
  const oldPage = location.hash.slice(1);
  const legacy = oldPage === 'approach' ? 'about' : oldPage;
  if (!preview && legacy !== 'opening' && pageOrder.includes(legacy)) {
    const url = pageUrl(legacy);
      location.replace(url.href);
  } else playOpeningIntro();
}

