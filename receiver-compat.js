// Compatibility shims only for the read-only TV receiver.
if(!Object.fromEntries)Object.fromEntries=function(entries){var o={};for(var pair of entries)o[pair[0]]=pair[1];return o;};
if(!Object.hasOwn)Object.hasOwn=function(o,k){return Object.prototype.hasOwnProperty.call(o,k);};
if(!Array.prototype.includes)Array.prototype.includes=function(v){return this.indexOf(v)!==-1;};
if(typeof CanvasRenderingContext2D!=='undefined'&&!CanvasRenderingContext2D.prototype.ellipse)CanvasRenderingContext2D.prototype.ellipse=function(x,y,rx,ry,rotation,start,end,ccw){this.save();this.translate(x,y);this.rotate(rotation);this.scale(rx,ry);this.arc(0,0,1,start,end,ccw);this.restore();};
window.addEventListener('error',function(e){var el=document.getElementById('msg');if(el){el.textContent='Błąd odbiornika TV: '+(e.message||'Nie udało się uruchomić grafiki.');document.getElementById('overlay').hidden=false;}});
