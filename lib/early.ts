/** Chromium would put a reloaded page back once loaded, even after a link has moved it */
export const EARLY_SCRIPT = `addEventListener('hashchange',function(){
if(document.readyState==='complete'||!location.hash)return;
history.scrollRestoration='manual';
addEventListener('load',function(){requestAnimationFrame(function(){requestAnimationFrame(function(){history.scrollRestoration='auto'})})})
})`;
