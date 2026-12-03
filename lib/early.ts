/** What the visitor did before the page's scripts ran. `acted`: they used the page, and no link has moved it since. `unsure`: it
    has just scrolled, perhaps by itself. */
export interface Early {
  acted: boolean;
  unsure: boolean;
  done: AbortController;
}

declare global {
  interface Window {
    popsEarly?: Early;
  }
}

/** Runs inline. Not the visitor's: the browser landing on the #section, scrolling as fonts move it (a tenth of a second either
    side), or putting a reloaded page back. */
export const EARLY_SCRIPT = `(function(){
var e=window.popsEarly={acted:false,unsure:false,done:new AbortController()},o={passive:true,signal:e.done.signal};
var used=false,first=true,scrolled=0,moved=0,top;
function on(type,then){addEventListener(type,then,o)}
function acted(){e.acted=used=true}
function land(){
var t=document.getElementById(location.hash.slice(1));
return t?t.getBoundingClientRect().top+scrollY-parseFloat(getComputedStyle(t).scrollMarginTop):NaN
}
function near(top){return Math.abs(top-scrollY)<=2}
function frame(){
if(e.done.signal.aborted)return;
var now=performance.now(),next=land();
if(Math.abs(next-top)>=1)moved=now;
top=next;
if(scrolled&&moved>scrolled-100)scrolled=0;
if(scrolled&&now-scrolled>=100){scrolled=0;e.acted=used||!near(top)}
e.unsure=!!scrolled&&!used&&!near(top);
requestAnimationFrame(frame)
}
on('wheel',acted);on('touchstart',acted);on('keydown',acted);on('pointerdown',acted);
on('hashchange',function(){e.acted=used=false;scrolled=0;first=!near(land())});
var visit=performance.getEntriesByType('navigation')[0];
if(visit&&(visit.type==='reload'||visit.type==='back_forward'))return;
frame();
on('scroll',function(){
if(isNaN(land()))return;
if(!first)scrolled=performance.now();
first=false
})
})()`;

/** The visitor has used the page before its scripts, after any link that moved it */
export const actedEarly = () => window.popsEarly?.acted ?? false;
