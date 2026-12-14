const paths = {
wave:'<path d="M2 10v4m4-9v14m4-17v20m4-16v12m4-15v18m4-12v6"/>',
monitor:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/>',
float:'<rect x="2" y="4" width="20" height="16" rx="2"/><rect x="11" y="10" width="8" height="7" rx="1"/>',
pause:'<rect x="5" y="4" width="4" height="16" rx="1" fill="currentColor"/><rect x="15" y="4" width="4" height="16" rx="1" fill="currentColor"/>',
play:'<path d="M6 4v16l14-8z" fill="currentColor"/>',
globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 12h18"/>',
download:'<path d="M3 15v4q0 2 2 2h14q2 0 2-2v-4M12 3v12m-5-5 5 5 5-5"/>',

history:'<path d="M3 5v5h5M3.4 10A9 9 0 1 1 5 18M12 7v5l3.5 2"/>',
bookmark:'<path d="M5.5 5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v16L12 17l-6.5 4Z"/>',
settings:'<path d="m9.5 3 .5-1h4l.8 2.4 2.1 1.2 2.5-.5 2 3.5-1.7 2v2.8l1.7 2-2 3.5-2.5-.5-2.1 1.2L14 22h-4l-.8-2.4-2.1-1.2-2.5.5-2-3.5 1.7-2v-2.8l-1.7-2 2-3.5 2.5.5 2.1-1.2Z"/><circle cx="12" cy="12" r="3.4"/>',
translate:'<path d="M2 5h12M8 3v2m3.8 0C11.1 10 7 14 3 16m1.8-8.2c1 2.7 3.1 4.9 5.6 6.3M12 21l4.9-12L22 21m-8.2-4h6.4"/>',
chat:'<path d="M14 14H8l-5 3V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3Z"/><path d="M17 8h1a3 3 0 0 1 3 3v10l-4-3h-6a3 3 0 0 1-3-3v-1"/>',
swap:'<path d="M3.5 8h17L16 3.5m4.5 12.5h-17L8 20.5"/>',
chevron:'<path d="m6.5 9.5 5.5 5.4 5.5-5.4"/>',
close:'<path d="m6 6 12 12M6 18 18 6"/>',
mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3"/>',
sound:'<path d="M3 9h4l5-4v14l-5-4H3zM15.7 8.7a5 5 0 0 1 0 6.6M18.6 5.7a9 9 0 0 1 0 12.6"/>',
expand:'<path d="M3.5 9V3.5H9m6 0h5.5V9m0 6v5.5H15m-6 0H3.5V15"/>',
copy:'<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M15.5 5V4a1.5 1.5 0 0 0-1.5-1.5H5A2.5 2.5 0 0 0 2.5 5v9A1.5 1.5 0 0 0 4 15.5h1"/>',
trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7"/>',
shuffle:'<path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q2.5 0 4-3M14.5 8Q16 6 18 6h3m-3-3 3 3-3 3"/>',
shield:'<path d="M12 2c-2 2-5 3-8 3v6q0 7 8 11 8-4 8-11V5q-4 0-8-3Z"/><path d="m8.7 11.6 2.2 2.1 4.6-4.6"/>',
search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
check:'<path d="m4 13 5 5L20 6"/>',
stop:'<rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor"/>',
hand:'<path d="m9 13-5-7a1.6 1.6 0 0 1 2.6-1.9l5 6.6L7.6 4a1.6 1.6 0 0 1 2.7-1.7l4.5 7-2.5-5a1.5 1.5 0 0 1 2.7-1.4l4.3 8.8c2.7 5.6-2.5 10.9-7.2 10-3.4-.6-5.2-3.5-9.6-7a1.8 1.8 0 0 1 2.3-2.7l2.7 2-5-5A1.5 1.5 0 0 1 5 7m14-4q2 1.3 2.3 4M2 18q1 2 3 3"/>',
heart:'<path d="M20.4 5.8c-2.5-2.8-6.3-2-8.4.6C9.8 3.8 6 3 3.6 5.8.6 9.4 2 14 12 21 22 14 23.4 9.4 20.4 5.8Z"/>',
pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.9"/>',
tag:'<path d="M3 4v7l9.4 9.5a2 2 0 0 0 2.8 0l5.3-5.3a2 2 0 0 0 0-2.8L11 3H4Z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
sun:'<circle cx="12" cy="12" r="4.6"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5m11-11L19 5"/>',
help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 5 2c-1.5 1-2 1-2 3m0 3h.01"/>',
};
export const icon = name=>'<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">'+paths[name]+'</svg>';
export function flag(lang){
 const code=lang.locale.split('-')[1];
 let art;
 if(code==='IN') art='<path fill="#ff922e" d="M0 0h24v8H0z"/><path fill="#12954a" d="M0 16h24v8H0z"/><circle cx="12" cy="12" r="3.1" fill="none" stroke="#173a8e" stroke-width=".7"/>'+Array.from({length:12},(_,i)=>'<path d="M12 9v6" stroke="#173a8e" stroke-width=".25" transform="rotate('+i*15+' 12 12)"/>').join('');
 if(code==='US') art='<path stroke="#db3651" stroke-width="1.86" d="M0 1h24M0 4.67h24M0 8.33h24M0 12h24M0 15.67h24M0 19.33h24M0 23h24"/><path fill="#234886" d="M0 0h12v13H0z"/>'+Array.from({length:20},(_,i)=>'<circle fill="white" cx="'+(1+(i%4)*3)+'" cy="'+(1+Math.floor(i/4)*2.5)+'" r=".65"/>').join('');
 if(art) return '<svg class="flag" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">'+art+'</svg>';
 return '<span class="flag nativeFlag" aria-hidden="true">'+lang.flag+'</span>';
}
