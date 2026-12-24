// hj-mova-card — MOVA / Dreame robot vacuum dashboard (mova-local-ha entities)
// hj, 2026-12. Inline Lovelace resource. Map tab embeds hj-house-card in plan mode (top view of the 3D house).
(() => {
if (customElements.get('hj-mova-card')) return;

const MODES = [['sweeping', 'Sweep', ['mdi:broom']], ['mopping', 'Mop', ['mdi:water']], ['sweeping_and_mopping', 'Sweep and mop', ['mdi:broom', 'mdi:plus', 'mdi:water']], ['mopping_after_sweeping', 'Mop after sweep', ['mdi:broom', 'mdi:arrow-right', 'mdi:water']]];
const SUCTION = [['quiet', 'Quiet'], ['standard', 'Standard'], ['strong', 'Strong'], ['turbo', 'Max']];
const VSTATE = { cleaning: 'Cleaning', docked: 'Docked', returning: 'Returning', paused: 'Paused', idle: 'Idle', error: 'Error', unavailable: 'Offline' };
// robot map room id -> {name, house room id}
const ROOMS = {
  1: ['PC Room', 'pc'], 2: ['Bathroom', 'bath2'], 3: ['Kids Room', 'kids'], 4: ['Laundry', 'laundry'], 5: ['Hallway', 'hall'],
  6: ['Living Room', 'living'], 7: ['Dining', null], 8: ['Bedroom', 'bedroom'], 9: ['Bed Bath', 'bath1'], 10: ['Dress Room', 'dress'],
  11: ['Entrance', 'entrance'], 12: ['Kitchen', 'kitchen']
};
// robot mm (x north->south, y west->east) -> house cm
const XF = { sx: 0.0899, ox: 731.7, sz: 0.0921, oz: 97.1 };
const IMG = 'https://global.dreametech.com/cdn/shop/files/Total-Right_01_ec27bd8f-f934-486f-9ac1-2fde3b106013_900x.jpg?v=1788406087';
const TANKS = [['detergent_status', 'Detergent', 'mdi:bottle-tonic-outline'], ['dust_bag_status', 'Dust bag', 'mdi:delete-variant']];
const CARE = [['main_brush', 'Main brush', 'mdi:brush', 'reset_main_brush'], ['side_brush', 'Side brush', 'mdi:pinwheel-outline', 'reset_side_brush'], ['filter', 'Filter', 'mdi:air-filter', 'reset_filter'], ['sensor_dirty', 'Sensors', 'mdi:eye-outline', 'reset_sensor'], ['wheel_dirty', 'Wheel', 'mdi:tire', 'reset_wheel']];
const SETTINGS = [
  ['switch', 'dnd', 'Do not disturb', 'mdi:weather-night'], ['dndtime', 'dnd', 'DND hours', 'mdi:clock-time-ten-outline'],
  ['range', 'volume', 'Volume', 'mdi:volume-high'], ['switch', 'child_lock', 'Child lock', 'mdi:lock-outline'],
  ['switch', 'auto_drying', 'Auto drying', 'mdi:fan'], ['switch', 'hot_washing', 'Hot washing', 'mdi:water-thermometer'],
  ['switch', 'carpet_boost', 'Carpet boost', 'mdi:rug'], ['switch', 'auto_add_detergent', 'Auto detergent', 'mdi:bottle-tonic-outline'],
  ['select', 'carpet_cleaning', 'Carpet handling', 'mdi:rug'],
  ['select', 'mop_pad_humidity', 'Mop humidity', 'mdi:water-percent'], ['select', 'cleaning_route', 'Route', 'mdi:map-marker-path'],
  ['select', 'cleangenius', 'CleanGenius', 'mdi:creation'], ['select', 'drying_time', 'Drying time', 'mdi:timer-outline'],
  ['select', 'washing_mode', 'Mop washing', 'mdi:washing-machine'], ['select', 'water_temperature', 'Wash water', 'mdi:thermometer-water'],
  ['select', 'self_clean_frequency', 'Mop wash', 'mdi:water-sync'], ['number', 'self_clean_area', 'Wash every (m²)', 'mdi:texture-box'],
  ['number', 'self_clean_time', 'Wash every (min)', 'mdi:timer-sand'], ['select', 'auto_empty_mode', 'Auto empty', 'mdi:delete-restore']
];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const CTYPE = { vacuum: 'Sweep', mop: 'Mop', vacuum_and_mop: 'Sweep and mop', mop_after_vacuum: 'Mop after sweep' };
// schedule API codes (mova-local EXTRAS: house kind)
const SUC_N = ['Quiet', 'Standard', 'Turbo', 'Max'];
const ROUTE_N = { 1: 'Standard', 2: 'Intensive', 3: 'Deep', 4: 'Quick' };
const CT_N = { 1: 'Sweep', 2: 'Sweep and mop', 3: 'Mop', 4: 'Mop after sweep' };
const CT_KEY = { vacuum: 1, vacuum_and_mop: 2, mop: 3, mop_after_vacuum: 4 };
const DETERGENT_LATCH = 'input_boolean.rv_detergent_low';
// shortcut items [room, suction 0..3, water 1..32, times 1..3, clean type 0..3, route | mop_water << 4 | mop_effect << 8, mop temp]
const SC_CT = [[0, 'Sweep'], [1, 'Mop'], [2, 'Sweep + mop'], [3, 'Mop after sweep']];
const SC_SUC = [[0, 'Quiet'], [1, 'Standard'], [2, 'Turbo'], [3, 'Max']];
const SC_ROUTE = [[1, 'Standard route'], [2, 'Intensive'], [3, 'Deep'], [4, 'Quick']];
const SC_TIMES = [[1, '1 pass'], [2, '2 passes'], [3, '3 passes']];
const SC_WATER = Array.from({ length: 32 }, (_, i) => [i + 1, 'Water ' + (i + 1)]);

// write only when the value changed: replacing nodes on every hass update makes iOS jump the scroll position
const tx = (e, v) => { v = v == null ? '' : String(v); if (e && e.textContent !== v) e.textContent = v; };
const htm = (e, h) => { if (e && e._h !== h) { e._h = h; e.innerHTML = h; } };
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CSS = `
:host{display:block;container-type:inline-size;--acc:var(--mova-accent,#2f7bf6);--glass:var(--mova-glass,rgba(255,255,255,.10));--glass2:var(--mova-glass2,rgba(255,255,255,.16));--line:var(--mova-line,rgba(255,255,255,.22));--raised:var(--nm-raised,inset 0 1px 0 rgba(255,255,255,.35),0 10px 30px rgba(0,0,0,.22));--raised-sm:var(--nm-raised-sm,inset 0 1px 0 rgba(255,255,255,.35),0 3px 10px rgba(0,0,0,.18));--inset:var(--nm-inset,inset 0 1px 2px rgba(0,0,0,.18));--tx:var(--primary-text-color);--tx2:var(--secondary-text-color)}
ha-card::before,ha-card::after{content:none!important;display:none!important}
ha-card{background:none!important;border:none!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;overflow:visible;color:var(--tx);font-family:var(--paper-font-body1_-_font-family,system-ui,sans-serif)}
*{box-sizing:border-box}
button{font:inherit;color:inherit;border:none;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.root{display:grid;grid-template-columns:minmax(300px,.85fr) 1.35fr;grid-template-rows:minmax(0,1fr) auto;gap:16px;height:var(--mova-h,clamp(600px,calc(100vh - 160px),820px))}
.left{display:flex;flex-direction:column;min-height:0}
.model{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--tx2);margin:2px 0 4px 4px}
.hdr{display:flex;align-items:center;gap:12px;margin-left:2px}
.hdr b{font-size:44px;font-weight:700;letter-spacing:-.02em;line-height:1.05}
.hdr .pct{font-size:40px;font-weight:300}
.hdr .pct small{font-size:20px;margin-left:2px;opacity:.7}
.bat{width:26px;height:13px;border:1.5px solid currentColor;border-radius:3px;position:relative;opacity:.85}
.bat:after{content:'';position:absolute;right:-4px;top:3px;width:2px;height:5px;background:currentColor;border-radius:0 1px 1px 0}
.bat i{position:absolute;left:1.5px;top:1.5px;bottom:1.5px;border-radius:1px;background:#3ccf5b}
.bat.chg i{background:#3ccf5b;animation:pulse 1.6s infinite}
.sub{color:var(--tx2);font-size:14px;margin:6px 0 0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.station{flex:1;min-height:200px;position:relative;display:flex;align-items:center;justify-content:center;margin-top:8px}
.stbox{position:relative;width:100%;max-width:min(100%,560px);aspect-ratio:1/.62;max-height:100%}
.stbox img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 50%;filter:drop-shadow(0 24px 30px rgba(0,0,0,.35));opacity:0;transition:opacity .5s}
.stbox img.ok{opacity:1}
.stbox.raw img{border-radius:22px}
.tanks{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 0 2px}
.tanks .pill{padding:0 13px}
.tank b{font-weight:700;margin-left:2px;color:#3ccf5b}
.tank.bad{background:rgba(230,70,60,.22);border-color:rgba(230,70,60,.6)}
.tank.bad b{color:#e5483c}
.ring{position:absolute;left:31.5%;top:55.5%;width:14%;height:8.9%;border-radius:50%;border:2px solid rgba(60,207,91,.9);box-shadow:0 0 12px rgba(60,207,91,.8),inset 0 0 8px rgba(60,207,91,.6);pointer-events:none}
.ring.run{border-color:rgba(70,150,255,.95);box-shadow:0 0 14px rgba(70,150,255,.9),inset 0 0 8px rgba(70,150,255,.6);animation:pulse 1.4s infinite}
.ring.err{border-color:rgba(240,70,60,.95);box-shadow:0 0 14px rgba(240,70,60,.9)}
.ring.off{display:none}
@keyframes pulse{50%{opacity:.35}}
.acts{display:flex;gap:10px;justify-content:center;flex-wrap:nowrap;margin-top:6px;min-width:0}
.acts .pill{flex:0 0 auto;padding:0 13px}
.acts .tank>span{display:none}
.pill{display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 15px;border-radius:999px;background:var(--glass2);border:1px solid var(--line);box-shadow:var(--raised-sm);font-size:13px;font-weight:500;white-space:nowrap;transition:transform .12s,background .2s}
.pill ha-icon{--mdc-icon-size:17px}
.pill:active{transform:scale(.95)}
.pill.arm{background:rgba(255,170,40,.35)}
.pill.act{color:#e5483c}
.pill.act ha-icon{animation:spin 2.4s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.pill[disabled]{opacity:.4;pointer-events:none}
.panel{position:relative;display:flex;flex-direction:column;min-height:0;border-radius:30px;background:var(--glass);border:1px solid var(--line);box-shadow:var(--raised);padding:12px;overflow:hidden}
.ptop{display:flex;align-items:center;gap:8px}
.tabs{display:flex;gap:2px;padding:4px;border-radius:999px;background:rgba(0,0,0,.10);box-shadow:var(--inset);overflow-x:auto;scrollbar-width:none}
.tab{display:flex;align-items:center;gap:6px;height:34px;padding:0 13px;border-radius:999px;font-size:13px;font-weight:500;opacity:.75;white-space:nowrap}
.tab ha-icon{--mdc-icon-size:18px}
.tab span{display:none}
.tabs{flex:1;justify-content:space-between}
.tab.on{opacity:1;background:var(--glass2);box-shadow:var(--raised-sm)}
.dnd{margin-left:auto;height:34px;padding:0 13px;font-size:13px}
.dnd.off{opacity:.45}
.body{position:relative;flex:1;min-height:0;margin-top:10px}
.pane{position:absolute;inset:0;display:none;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.pane.on{display:block}
.mapbox{position:absolute;inset:0;border-radius:20px;overflow:hidden}
.mapbox hj-house-card{position:absolute;inset:0}
.ovl{position:absolute;inset:0;touch-action:pan-y}
.ovl svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.ovl polygon{fill:rgba(47,123,246,.0);stroke:none;transition:fill .2s}
.ovl polygon.sel{fill:rgba(47,123,246,.28);stroke:rgba(47,123,246,.9);stroke-width:2}
.ovl polygon.done{fill:rgba(60,207,91,.18)}
.chip{position:absolute;transform:translate(-50%,-50%);height:26px;padding:0 10px;border-radius:999px;background:rgba(255,255,255,.88);color:#222;font-size:12px;font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,.25);white-space:nowrap;display:flex;align-items:center;gap:4px}
.chip.sel{background:var(--acc);color:#fff}
.chip.cur:before{content:'';width:7px;height:7px;border-radius:50%;background:#3ccf5b;box-shadow:0 0 6px #3ccf5b}
.bot{position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:radial-gradient(circle at 50% 40%,#fff,#d9dde2);border:2px solid #2b2f35;box-shadow:0 0 0 4px rgba(47,123,246,.35),0 2px 6px rgba(0,0,0,.4);pointer-events:none;transition:left .8s,top .8s}
.bot:after{content:'';position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;background:#2f7bf6;border-radius:50%}
.dock{position:absolute;margin:-10px 0 0 -10px;width:20px;height:20px;border-radius:6px;background:#2b2f35;color:#fff;display:flex;align-items:center;justify-content:center;pointer-events:none;--mdc-icon-size:13px}
.side{position:absolute;left:10px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:10px}
.rb{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--glass2);border:1px solid var(--line);box-shadow:var(--raised-sm);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);--mdc-icon-size:19px}
.rb:active{transform:scale(.92)}
.rb.rp{position:relative}
.rb .rpt{position:absolute;right:-3px;bottom:-3px;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:var(--acc);color:#fff;font-size:11px;font-weight:700;line-height:17px;text-align:center}
.pfoot{display:flex;justify-content:space-between;gap:10px;font-size:12px;color:var(--tx2);padding:10px 8px 2px}
.pfoot b{color:var(--tx)}
.drive{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;height:100%}
.pad{position:relative;width:230px;height:230px;border-radius:50%;background:var(--glass2);border:1px solid var(--line);box-shadow:var(--raised)}
.pad button{position:absolute;width:64px;height:64px;border-radius:50%;display:flex;align-items:center;justify-content:center;--mdc-icon-size:30px;touch-action:none}
.pad button:active,.pad button.on{background:rgba(47,123,246,.3)}
.pad .u{left:83px;top:8px}.pad .d{left:83px;bottom:8px}.pad .l{left:8px;top:83px}.pad .r{right:8px;top:83px}
.pad .c{left:83px;top:83px;background:var(--glass);box-shadow:var(--raised-sm)}
.hint{font-size:12px;color:var(--tx2);text-align:center;max-width:320px}
.list{display:flex;flex-direction:column;gap:8px;padding:2px 4px}
.ordh{margin-top:0}
.row .num{width:22px;text-align:center;opacity:.65;font-weight:600}
.row .rb[disabled]{opacity:.25;pointer-events:none}
.row{display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 14px;border-radius:16px;background:var(--glass2);border:1px solid var(--line)}
.row ha-icon{--mdc-icon-size:20px;opacity:.85}
.row .t{flex:1;min-width:0}
.row .t div{font-size:14px;font-weight:500}
.row .t small{font-size:12px;color:var(--tx2)}
.meter{height:6px;border-radius:3px;background:rgba(0,0,0,.15);box-shadow:var(--inset);margin-top:6px;overflow:hidden}
.meter i{display:block;height:100%;border-radius:3px;background:#3ccf5b}
.meter i.w{background:#f0a030}.meter i.e{background:#e5483c}
.row .v{font-size:15px;font-weight:600;min-width:42px;text-align:right}
.rst{height:32px;padding:0 11px;font-size:12px;gap:5px;flex:none}
.rst ha-icon{--mdc-icon-size:15px}
.tg{width:44px;height:26px;border-radius:13px;background:rgba(0,0,0,.2);box-shadow:var(--inset);position:relative;transition:background .2s;flex:none}
.tg:after{content:'';position:absolute;left:3px;top:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:left .2s}
.tg.on{background:var(--acc)}.tg.on:after{left:21px}
.row select{font:inherit;font-size:13px;color:var(--tx);background:var(--glass);border:1px solid var(--line);border-radius:10px;padding:5px 8px}
.row select option{color:#222}
.rng{display:flex;align-items:center;gap:8px;width:46%;min-width:140px}
.rng input{flex:1;accent-color:var(--acc)}
.rv{min-width:26px;text-align:right;font-size:13px;font-weight:600}
.tm{display:flex;align-items:center;gap:4px}
.tm input{font:inherit;font-size:13px;color:var(--tx);background:var(--glass);border:1px solid var(--line);border-radius:10px;padding:4px 6px}
.alert{display:flex;flex-direction:column;gap:8px;margin-top:10px}
.errb{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px 8px 12px;border-radius:18px;background:rgba(229,72,60,.14);border:1px solid rgba(229,72,60,.45);color:#e5483c;font-size:13px;font-weight:500}
.errb>ha-icon{--mdc-icon-size:18px}
.errb .et{flex:1;min-width:120px}
.errb .pill,.runb .pill{height:32px;padding:0 12px;font-size:12px;color:var(--tx)}
.runb{display:flex;gap:8px;flex-wrap:wrap}.runb .pill[disabled]{opacity:.4;pointer-events:none}.start>div:last-child{min-width:0;overflow:hidden}.start b,.start small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.runb .pill ha-icon{--mdc-icon-size:15px}
.sect{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--tx2);margin:12px 8px 2px}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.stat{padding:10px 12px;border-radius:16px;background:var(--glass2);border:1px solid var(--line);box-shadow:var(--inset)}
.stat b{display:block;font-size:17px}.stat small{font-size:11px;color:var(--tx2)}
.badge{font-size:11px;font-weight:600;padding:3px 9px;border-radius:999px;background:rgba(0,0,0,.08);color:var(--tx2);flex:none}
.badge.on{background:rgba(60,207,91,.2);color:#2a9d48}
.badge.bad{background:rgba(229,72,60,.16);color:#e5483c}
.stn{display:flex;gap:8px;flex-wrap:wrap;padding:2px 4px}
.stn .pill[disabled]{opacity:.4;pointer-events:none}
.empty{font-size:13px;color:var(--tx2);padding:6px 10px}
.sd{width:min(420px,100%);text-align:left;max-height:calc(100vh - 40px);overflow:auto}
.sd .fr{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--line);font-size:14px}
.sd select,.sd input[type=time]{font:inherit;font-size:14px;color:var(--tx);background:var(--glass);border:1px solid var(--line);border-radius:10px;padding:5px 8px}
.sd select option{color:#222}
.sd .rng{width:58%}
.days{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}
.day{width:32px;height:30px;border-radius:9px;font-size:11px;font-weight:600;background:rgba(0,0,0,.08)}
.day.on{background:var(--acc);color:#fff}
.sd .hint2{font-size:11px;color:var(--tx2);margin-top:6px}
.sd .mb{margin-top:14px}
.sd .del{flex:0 0 auto;color:#e5483c}
.row.sch{cursor:pointer}
.dd,.tbtn{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 10px 0 12px;border-radius:10px;background:var(--glass);border:1px solid var(--line);font-size:13px;color:var(--tx);white-space:nowrap;flex:none}
.dd ha-icon,.tbtn ha-icon{--mdc-icon-size:16px;color:var(--tx2)}
.mbk{position:fixed;inset:0;z-index:130}
.menu{position:fixed;min-width:140px;max-height:min(320px,60vh);overflow:auto;padding:6px;border-radius:16px;background:var(--mova-dlg-bg,var(--ha-card-background,var(--card-background-color,#f4efe7)));backdrop-filter:blur(30px) saturate(180%);-webkit-backdrop-filter:blur(30px) saturate(180%);border:1px solid var(--line);box-shadow:0 14px 36px rgba(0,0,0,.3);color:var(--tx);display:flex;flex-direction:column;gap:2px;scrollbar-width:thin}
.mi2{display:block;width:100%;text-align:left;padding:9px 12px;border-radius:10px;font-size:14px;white-space:nowrap;color:var(--tx)}
.mi2:hover{background:rgba(127,127,127,.14)}
.mi2.on{background:var(--acc);color:#fff}
.menu.tmenu{max-height:none;overflow:visible}
.tcols{display:flex;gap:6px}
.tcol{height:216px;overflow:auto;display:flex;flex-direction:column;gap:2px;scrollbar-width:none;padding:0 2px}
.tcol::-webkit-scrollbar{display:none}
.tcol .mi2{text-align:center;padding:8px 16px}
.tmenu .pill{justify-content:center;margin-top:6px;height:38px}
.tmenu .go{background:linear-gradient(180deg,#4b8dfb,#1f66e5);color:#fff;border-color:transparent}
.sd .fr.col{flex-direction:column;align-items:stretch}
.dlg.sd{text-align:left}
.dlg.sd h3{text-align:center}
.sd .days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}
.sd .day{width:auto;height:34px}
.dis{opacity:.45;pointer-events:none}
.dlg.scd{width:min(600px,100%);max-height:88vh;overflow:auto}
.scd .tin{flex:1;max-width:62%;font:inherit;font-size:14px;color:var(--tx);background:var(--glass);border:1px solid var(--line);border-radius:10px;padding:7px 10px;outline:none}
.sclist{display:flex;flex-direction:column;gap:8px}
.sclist.lock{opacity:.5;pointer-events:none}
.scr{padding:8px 10px;border-radius:14px;background:var(--glass2);border:1px solid var(--line)}
.scr.all{background:transparent;border-style:dashed}
.sch2{display:flex;align-items:center;gap:10px}
.sch2 b{flex:1;min-width:0;font-weight:500;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sch2 .rb{width:32px;height:32px}
.scc{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.scr.all .scc{margin-top:0}
.scc .dd{height:30px;font-size:12px;padding:0 8px 0 10px}
.scr.off .scc{display:none}
.scr.off b{opacity:.5}
.rb.go{background:linear-gradient(180deg,#4b8dfb,#1f66e5);color:#fff;border-color:transparent}
.bar{grid-column:1/-1;display:flex;align-items:center;gap:14px;padding:10px 12px;border-radius:30px;background:var(--glass);border:1px solid var(--line);box-shadow:var(--raised);flex-wrap:wrap}
.start{display:flex;align-items:center;gap:12px;height:56px;min-width:200px;padding:0 22px 0 12px;border-radius:999px;background:linear-gradient(180deg,#4b8dfb,#1f66e5);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 6px 18px rgba(31,102,229,.45);text-align:left}
.start .ic{width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.25);display:flex;align-items:center;justify-content:center;--mdc-icon-size:20px}
.start b{display:block;font-size:17px}.start small{font-size:12px;opacity:.85}
.start:active{transform:scale(.97)}
.circ{width:50px;height:50px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--glass2);border:1px solid var(--line);box-shadow:var(--raised-sm);--mdc-icon-size:21px}
.circ:active{transform:scale(.93)}
.vsep{width:1px;height:40px;background:var(--line)}
.seg{display:flex;gap:2px;padding:4px;border-radius:999px;background:rgba(0,0,0,.10);box-shadow:var(--inset);flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
.seg .mi{display:none;align-items:center;font-style:normal}
.seg .mi ha-icon{--mdc-icon-size:16px}
.seg .mi .ar{--mdc-icon-size:11px;opacity:.6;margin:0 -1px}
.seg button{display:flex;align-items:center;justify-content:center;gap:6px;height:38px;padding:0 12px;border-radius:999px;font-size:13px;font-weight:500;white-space:nowrap;opacity:.78}
.seg button.on{opacity:1;background:var(--glass2);box-shadow:var(--raised-sm)}
.seg.pair{flex:1 1 0;min-width:210px}
.bar .seg{height:46px;box-sizing:border-box;align-items:center}
.seg.pair button{height:38px;overflow:hidden;line-height:1.1}
.seg.pair ha-icon{--mdc-icon-size:18px}
.seg.pair button{flex:1 1 0;min-width:0;padding:0 10px}
.seg.pair button.dis{opacity:.45;pointer-events:none}
.suc{flex:1;min-width:170px;padding:0 6px}
.suc .h{display:flex;justify-content:space-between;font-size:13px;color:var(--tx2)}.suc .h b{color:var(--tx)}
.track{position:relative;height:30px;margin-top:4px;touch-action:none;cursor:pointer}
.track:before{content:'';position:absolute;left:0;right:0;top:12px;height:6px;border-radius:3px;background:rgba(0,0,0,.16);box-shadow:var(--inset)}
.track .fill{position:absolute;left:0;top:12px;height:6px;border-radius:3px;background:rgba(255,255,255,.75)}
.track .dot{position:absolute;top:13px;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:var(--tx2)}
.track .knob{position:absolute;top:2px;width:52px;height:26px;margin-left:-26px;border-radius:13px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.3);transition:left .2s}
.ticks{display:flex;justify-content:space-between;font-size:11px;color:var(--tx2)}
.ticks span.on{color:var(--tx);font-weight:600}
.toast{position:absolute;left:50%;bottom:90px;transform:translateX(-50%);padding:8px 16px;border-radius:999px;background:rgba(20,20,20,.85);color:#fff;font-size:13px;opacity:0;transition:opacity .3s;pointer-events:none;z-index:9}
.toast.on{opacity:1}
.modal{position:fixed;inset:0;z-index:100;display:none;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.35);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
.modal.on{display:flex}
.dlg.pmd{width:min(430px,100%);max-height:92vh;overflow:auto}
.dlg.pmd img{display:block;width:100%;max-height:62vh;object-fit:contain;border-radius:14px;background:rgba(0,0,0,.06);margin:0 0 12px}
.dlg.pmd img:not([src]){display:none}
.dlg.pmd p:empty{display:none}
.dlg{width:min(340px,100%);padding:22px 20px 18px;border-radius:26px;background:var(--mova-dlg-bg,var(--ha-card-background,var(--card-background-color,#f4efe7)));color:var(--tx);box-shadow:0 20px 50px rgba(0,0,0,.35);text-align:center;backdrop-filter:blur(30px) saturate(180%);-webkit-backdrop-filter:blur(30px) saturate(180%)}
.dlg h3{margin:0 0 8px;font-size:18px;font-weight:600}
.dlg p{margin:0 0 18px;font-size:13px;line-height:1.45;color:var(--tx2)}
.dlg .mb{display:flex;gap:10px;justify-content:center}
.dlg .pill{flex:1;justify-content:center;height:42px}
.dlg .ok{background:#e5483c;color:#fff;border-color:transparent}
.sgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:4px 0 14px}
.sgrid .pill{flex-direction:column;justify-content:center;height:auto;min-height:84px;padding:12px 6px;gap:7px;border-radius:20px;white-space:normal;text-align:center;font-size:12px;line-height:1.2}
.sgrid .pill ha-icon{--mdc-icon-size:26px}
.dlg .go{background:linear-gradient(180deg,#4b8dfb,#1f66e5);color:#fff;border-color:transparent}
.wrapall{position:relative}
@container (max-width:860px){
  .root{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto;height:auto;gap:12px}
  .left,.panel,.bar,.ptop,.tabs{min-width:0}
  .station{height:170px;flex:none;margin-top:4px}
  .stbox{max-width:270px}
  .tanks,.acts{gap:6px}
  .acts .pill{padding:0 10px}
  .tanks .pill,.acts .pill{height:34px;padding:0 11px;font-size:12px;gap:5px}
  .tanks .pill ha-icon,.acts .pill ha-icon{--mdc-icon-size:15px}
  .dnd{padding:0 10px;flex:none}
  .panel{padding:10px}
  .pfoot{white-space:nowrap;padding:8px 6px 2px}
  .pfoot>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis}
  .pfoot>span:last-child{flex:none}
  .pfoot .fh{display:none}
  .panel:not(.t-map){height:auto}
  .panel:not(.t-map) .body{flex:none}
  .panel:not(.t-map) .pane.on{position:relative;inset:auto;overflow:visible}
  .drive{min-height:320px}
  .bar{padding:8px;gap:10px}
  .panel{height:400px}
  .side{top:auto;bottom:6px;left:6px;transform:none;flex-direction:row}
  .rb{width:36px;height:36px}
  .chip{height:22px;padding:0 7px;font-size:11px}
  .hdr b{font-size:36px}.hdr .pct{font-size:32px}
  .vsep{display:none}
  .start{flex:1;min-width:0}
  .seg{order:5;width:100%}
  .seg.pair{order:6;flex:0 0 100%;width:100%;min-width:0}
  .suc{order:6;min-width:100%}
}
@container (max-width:520px){
  .tab span{display:none}
  .tabs{flex:1;justify-content:space-between}
  .tab{padding:0 14px}
  .seg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
  .seg.pair{grid-template-columns:repeat(2,minmax(0,1fr))}
  .seg.pair button{gap:8px;padding:0 8px}
  .seg button span{display:none}
  .seg .mi{display:flex}
  .seg button{padding:0 4px}
  .seg .mi ha-icon{--mdc-icon-size:19px}
  .dnd span{font-size:12px}
}
`;

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function icon(n) { const i = document.createElement('ha-icon'); i.setAttribute('icon', n); return i; }
function title(s) { return String(s || '').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()); }

// white-background removal (flood fill from the border), cached per url
const CUT = {};
function cutout(url) {
  if (CUT[url]) return CUT[url];
  CUT[url] = new Promise((res, rej) => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => {
      try {
        const w = im.naturalWidth, h = im.naturalHeight, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0); const d = cx.getImageData(0, 0, w, h), p = d.data;
        const seen = new Uint8Array(w * h), st = [];
        const bg = (i) => { const r = p[i * 4], g = p[i * 4 + 1], b = p[i * 4 + 2], mn = Math.min(r, g, b); return mn > 196 && Math.max(r, g, b) - mn < 18; };
        for (let x = 0; x < w; x++) { st.push(x, (h - 1) * w + x); }
        for (let y = 0; y < h; y++) { st.push(y * w, y * w + w - 1); }
        while (st.length) {
          const i = st.pop(); if (seen[i] || !bg(i)) continue; seen[i] = 1;
          const mn = Math.min(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]);
          p[i * 4 + 3] = Math.max(0, Math.min(255, Math.round((244 - mn) / 48 * 255)));
          const x = i % w;
          if (x > 0) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (i >= w) st.push(i - w); if (i < w * (h - 1)) st.push(i + w);
        }
        cx.putImageData(d, 0, 0); res(cv.toDataURL('image/png'));
      } catch (e) { rej(e); }
    };
    im.onerror = rej; im.src = url;
  });
  return CUT[url];
}

class HjMovaCard extends HTMLElement {
  setConfig(c) {
    if (!c || !c.entity) throw new Error('entity is required (vacuum.*)');
    this._c = Object.assign({}, c);
    this._p = c.prefix || c.entity.split('.')[1];
    this._rooms = {}; for (const k in ROOMS) this._rooms[k] = { name: ROOMS[k][0], house: ROOMS[k][1] };
    for (const k in (c.rooms || {})) this._rooms[k] = Object.assign({}, this._rooms[k] || {}, c.rooms[k]);
    this._xf = Object.assign({}, XF, c.transform || {});
    this._sel = new Set();
    this._tab = this._tab || 'map';
  }
  getCardSize() { return 12; }
  getGridOptions() { return { columns: 'full' }; }
  set hass(h) { this._h = h; if (!this._root) this._build(); this._update(); if (this._hcOk) this._hc.hass = h; }
  connectedCallback() { if (this._root) this._place(); }

  e(dom, suf) { return dom + '.' + this._p + '_' + suf; }
  st(id) { return this._h && this._h.states[id]; }
  sv(id) { const s = this.st(id); return s ? s.state : undefined; }
  call(dom, svc, data) {
    this._haptic();
    return this._h.callService(dom, svc, data).catch((e) => this._toast((e && e.message) || 'Failed'));
  }
  press(suf) { return this.call('button', 'press', { entity_id: this.e('button', suf) }); }
  _haptic() { try { window.dispatchEvent(new CustomEvent('haptic', { detail: 'light' })); } catch (e) { /* none */ } }
  _toast(t) { this._t.textContent = t; this._t.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => this._t.classList.remove('on'), 2200); }
  // low detergent: the latch decides (an automation turns it on when the robot goes installed -> low, Refilled turns it off);
  // without a latch helper, fall back to the robot's sensor
  _detLow() {
    const L = this.st(this._c.detergent_latch || DETERGENT_LATCH);
    if (L) return L.state === 'on';
    return this.sv(this.e('sensor', 'detergent_status')) === 'low_detergent';
  }
  _menu(anchor, build) {
    if (this._mbk) this._mbk.remove();
    const bk = el('div', 'mbk'), m = el('div', 'menu'); bk.appendChild(m);
    const close = () => { bk.remove(); if (this._mbk === bk) this._mbk = null; };
    bk.addEventListener('click', (e) => { if (e.target === bk) close(); });
    build(m, close); this._root.appendChild(bk); this._mbk = bk;
    const r = anchor.getBoundingClientRect(); m.style.minWidth = r.width + 'px';
    const mw = m.offsetWidth, mh = m.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    let top = r.bottom + 6; if (top + mh > vh - 8) top = Math.max(8, r.top - 6 - mh);
    m.style.left = Math.min(Math.max(8, r.right - mw), vw - mw - 8) + 'px'; m.style.top = top + 'px';
    return m;
  }
  _pickOpt(anchor, opts, cur, cb) {
    const m = this._menu(anchor, (m, close) => { for (const [v, l] of opts) { const it = el('button', 'mi2' + (String(v) === String(cur) ? ' on' : ''), l); it.addEventListener('click', () => { close(); cb(v); }); m.appendChild(it); } });
    const on = m.querySelector('.on'); if (on) m.scrollTop = on.offsetTop - m.clientHeight / 2 + on.offsetHeight / 2;
  }
  _pickTime(anchor, cur, cb) {
    let [h, mi] = String(cur || '00:00').split(':'); const cs = [];
    this._menu(anchor, (m, close) => {
      m.classList.add('tmenu'); const cols = el('div', 'tcols'); m.appendChild(cols);
      for (const [n, val, set] of [[24, h, (v) => { h = v; }], [60, mi, (v) => { mi = v; }]]) {
        const c = el('div', 'tcol'); cs.push(c);
        for (let i = 0; i < n; i++) { const v = String(i).padStart(2, '0'); const b = el('button', 'mi2' + (v === val ? ' on' : ''), v); b.addEventListener('click', () => { c.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); b.classList.add('on'); set(v); }); c.appendChild(b); }
        cols.appendChild(c);
      }
      const ok = el('button', 'pill go', 'Done'); ok.addEventListener('click', () => { close(); cb(h + ':' + mi); }); m.appendChild(ok);
    });
    for (const c of cs) { const o = c.querySelector('.on'); if (o) c.scrollTop = o.offsetTop - c.clientHeight / 2 + o.offsetHeight / 2; }
  }
  // dropdown button: .value get/set, ._opts [[value,label]]
  _dd(opts, onPick) {
    const b = el('button', 'dd'); const lb = el('span'); b.appendChild(lb); b.appendChild(icon('mdi:chevron-down')); b._opts = opts || [];
    Object.defineProperty(b, 'value', { get: () => b._v, set: (v) => { b._v = String(v); const o = b._opts.find((x) => String(x[0]) === b._v); tx(lb, o ? o[1] : b._v); } });
    b.addEventListener('click', (ev) => { ev.stopPropagation(); this._pickOpt(b, b._opts, b._v, (v) => { b.value = v; if (onPick) onPick(v); }); });
    return b;
  }
  _tb(onPick) {
    const b = el('button', 'tbtn'); const lb = el('span', null, '--:--'); b.appendChild(lb); b.appendChild(icon('mdi:clock-outline'));
    Object.defineProperty(b, 'value', { get: () => b._v || '', set: (v) => { b._v = String(v || ''); lb.textContent = b._v || '--:--'; } });
    b.addEventListener('click', (ev) => { ev.stopPropagation(); this._pickTime(b, b._v || '10:00', (v) => { b.value = v; if (onPick) onPick(v); }); });
    return b;
  }
  _drying() { return this.sv(this.e('sensor', 'self_wash_base_status')) === 'drying' || this.sv(this.e('sensor', 'state')) === 'drying'; }
  _ask(t, msg, ok, fn, danger) {
    const m = this._modal; m.querySelector('h3').textContent = t; m.querySelector('p').textContent = msg; this._mOk.textContent = ok;
    this._mOk.className = 'pill ' + (danger === false ? 'go' : 'ok');
    this._mFn = fn; m.classList.add('on');
  }
  _more(id) { this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: id }, bubbles: true, composed: true })); }

  // ------------------------------------------------------------------ DOM
  _build() {
    const r = this._root = this.attachShadow({ mode: 'open' });
    r.appendChild(el('style', null, CSS));
    const card = el('ha-card'); r.appendChild(card);
    const wa = el('div', 'wrapall'); card.appendChild(wa);
    const root = el('div', 'root'); wa.appendChild(root);
    this._t = el('div', 'toast'); wa.appendChild(this._t);
    const md = this._modal = el('div', 'modal'); const dg = el('div', 'dlg'); md.appendChild(dg);
    dg.appendChild(el('h3')); dg.appendChild(el('p'));
    const btns = el('div', 'mb'); dg.appendChild(btns);
    const cn = el('button', 'pill', 'Cancel'); this._mOk = el('button', 'pill ok', 'OK'); btns.appendChild(cn); btns.appendChild(this._mOk);
    const close = () => { md.classList.remove('on'); this._mFn = null; };
    cn.addEventListener('click', close); md.addEventListener('click', (e) => { if (e.target === md) close(); });
    this._mOk.addEventListener('click', () => { const f = this._mFn; close(); if (f) f(); });
    r.appendChild(md);
    const pm = this._pm = el('div', 'modal'); const pd = el('div', 'dlg pmd'); pm.appendChild(pd);
    this._pmT = el('h3'); this._pmI = el('img'); this._pmS = el('p'); pd.appendChild(this._pmT); pd.appendChild(this._pmI); pd.appendChild(this._pmS);
    const pb = el('div', 'mb'); const pc = el('button', 'pill', 'Close'); pb.appendChild(pc); pd.appendChild(pb);
    const pclose = () => { pm.classList.remove('on'); this._pmI.removeAttribute('src'); if (this._pmU) { URL.revokeObjectURL(this._pmU); this._pmU = null; } };
    pc.addEventListener('click', pclose); pm.addEventListener('click', (e) => { if (e.target === pm) pclose(); });
    r.appendChild(pm);

    // left: status + station
    const L = el('div', 'left'); root.appendChild(L);
    L.appendChild(el('div', 'model', this._c.title || 'Dreame X40 Master'));
    const hd = el('div', 'hdr'); L.appendChild(hd);
    this._sT = el('b'); hd.appendChild(this._sT);
    this._sP = el('span', 'pct'); hd.appendChild(this._sP);
    this._bat = el('div', 'bat'); this._batI = el('i'); this._bat.appendChild(this._batI); hd.appendChild(this._bat);
    this._sub = el('div', 'sub'); if (this._c.show_status) L.appendChild(this._sub);
    const al = el('div', 'alert'); L.appendChild(al);
    const eb = this._errBox = el('div', 'errb'); eb.appendChild(icon('mdi:alert-circle')); this._errT = el('span', 'et'); eb.appendChild(this._errT); al.appendChild(eb);
    this._errBtns = [['clear_warning', 'Clear', 'Clear the warning?', 'If the cause is still there, the robot raises it again.'], ['acknowledge_self_clean_error', 'Acknowledge', 'Acknowledge the station error?', 'Do this after you fixed the station or mop washing problem.']].map(([suf, nm, q, m]) => {
      const b = el('button', 'pill', nm); b.addEventListener('click', () => this._ask(q, m, nm, () => this.press(suf).then(() => this._toast(nm + ' sent')), false)); eb.appendChild(b); return { b, suf };
    });
    const run = this._runBox = el('div', 'runb'); al.appendChild(run);
    this._runBtns = [['skip_current_area', 'mdi:skip-next', 'Skip room', 'Skip the room being cleaned now?'], ['mop_again_dirty_areas', 'mdi:water-sync', 'Mop again', 'Mop the dirty spots again after this clean?'], ['cancel_mop_again', 'mdi:close', 'Cancel mop again', 'Cancel the extra mopping?']].map(([suf, ic, nm, q]) => {
      const b = el('button', 'pill'); b.appendChild(icon(ic)); b.appendChild(el('span', null, nm));
      b.addEventListener('click', () => this._ask(q, 'The robot does it right away.', 'OK', () => this.press(suf).then(() => this._toast(nm)), false)); run.appendChild(b); return { b, suf };
    });
    const stn = el('div', 'station'); L.appendChild(stn);
    const box = this._stbox = el('div', 'stbox'); stn.appendChild(box);
    const img = el('img'); img.alt = ''; box.appendChild(img);
    const url = this._c.image || IMG;
    cutout(url).then((u) => { img.src = u; img.classList.add('ok'); })
      .catch(() => { box.classList.add('raw'); img.src = url; img.classList.add('ok'); });
    const trow = el('div', 'tanks'); L.insertBefore(trow, stn);
    this._tanks = TANKS.map((t) => {
      const n = el('button', 'pill tank'); n.appendChild(icon(t[2])); n.appendChild(el('span', null, t[1]));
      const b = el('b', null, '--'); n.appendChild(b);
      n.addEventListener('click', () => {
        if (t[0] === 'detergent_status' && this.st(this._c.detergent_latch || DETERGENT_LATCH) && this._detLow()) {
          this._ask('Detergent refilled?', 'Clears the low detergent mark. The robot reports low detergent only while it adds it, so the mark stays until you clear it.', 'Refilled',
            () => this.call('input_boolean', 'turn_off', { entity_id: this._c.detergent_latch || DETERGENT_LATCH }), false);
        } else this._more(this.e('sensor', t[0]));
      });
      trow.appendChild(n); return { n, b, id: this.e('sensor', t[0]), k: t[0] };
    });
    const appBtn = el('button', 'pill'); appBtn.appendChild(icon('mdi:cog-outline')); appBtn.appendChild(el('span', null, 'App')); appBtn.title = 'MOVA Local settings';
    appBtn.addEventListener('click', () => { this._haptic(); history.pushState(null, '', this._c.app_path || '/app/08b661b4_mova_local'); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); });
    trow.appendChild(appBtn);
    this._ring = el('div', 'ring'); if (this._c.ring_pos) { this._ring.style.left = this._c.ring_pos[0] + '%'; this._ring.style.top = this._c.ring_pos[1] + '%'; } box.appendChild(this._ring);
    const acts = el('div', 'acts'); L.appendChild(acts);
    const stSh = this._stSheet = el('div', 'modal'), sdg = el('div', 'dlg'); stSh.appendChild(sdg);
    sdg.appendChild(el('h3', null, 'Station')); this._stSub = el('p'); sdg.appendChild(this._stSub);
    const sg = el('div', 'sgrid'); sdg.appendChild(sg);
    const smb = el('div', 'mb'), scl = el('button', 'pill', 'Close'); smb.appendChild(scl); sdg.appendChild(smb);
    const shClose = () => stSh.classList.remove('on');
    scl.addEventListener('click', shClose); stSh.addEventListener('click', (e) => { if (e.target === stSh) shClose(); }); sg.addEventListener('click', (e) => { if (e.target !== sg) shClose(); }, true);
    r.appendChild(stSh);
    const stm = this._stMain = el('button', 'pill'); stm.appendChild(icon('mdi:home-import-outline')); stm.appendChild(el('span', null, 'Station'));
    stm.addEventListener('click', () => { this._haptic(); stSh.classList.add('on'); }); acts.appendChild(stm);
    for (const t of this._tanks) { acts.insertBefore(t.n, stm); t.n.title = t.n.querySelector('span').textContent; }
    acts.appendChild(appBtn); trow.remove();
    this._aBtns = [['mdi:water', 'Wash mops', 'self_clean', 'Wash the mop pads now?', 'Wash'], ['mdi:fan', 'Dry mops', 'manual_drying', 'Start drying the mop pads?', 'Dry'], ['mdi:tray-arrow-down', 'Empty bin', 'start_auto_empty', 'Empty the dust bin into the dust bag?', 'Empty']].map(([ic, nm, suf, q, ok]) => {
      const b = el('button', 'pill'); b.appendChild(icon(ic)); const s = el('span', null, nm); b.appendChild(s);
      b.addEventListener('click', () => {
        if (suf === 'manual_drying' && this._drying()) {
          const pg = this.sv(this.e('sensor', 'drying_progress')), lf = this.sv(this.e('sensor', 'drying_left'));
          const info = [pg && !isNaN(parseFloat(pg)) ? Math.round(pg) + '% done' : '', lf && !isNaN(parseFloat(lf)) ? Math.round(lf) + ' min left' : ''].filter(Boolean).join(' · ');
          return this._ask('Stop drying?', (info ? info + '. ' : '') + 'The mop pads stay damp if you stop now.', 'Stop', () => this.press(suf).then(() => this._toast('Drying stopped')));
        }
        this._ask(q, 'The station starts right away.', ok, () => this.press(suf).then(() => this._toast(nm + ' started')), false);
      });
      sg.appendChild(b); return { b, suf };
    });
    this._stnBtns = [['water_tank_draining', 'mdi:water-pump', 'Drain water', 'Drain the station water tank?', 'The station pumps out its water now.'], ['base_station_cleaning', 'mdi:car-wash', 'Clean station', 'Run station self-cleaning?', 'The station cleans its wash tray now.']].map(([suf, ic, nm, q, m]) => {
      const b = el('button', 'pill'); b.appendChild(icon(ic)); b.appendChild(el('span', null, nm));
      b.addEventListener('click', () => this._ask(q, m, 'Start', () => this.press(suf).then(() => this._toast(nm + ' started')), false)); sg.appendChild(b); return { b, suf };
    });
    this._stnNote = el('div');

    // right: panel with tabs
    const P = this._panel = el('div', 'panel'); root.appendChild(P);
    const top = el('div', 'ptop'); P.appendChild(top);
    const tabs = el('div', 'tabs'); top.appendChild(tabs);
    this._tabBtns = {};
    for (const [k, ic, nm] of [['map', 'mdi:map-outline', 'Map'], ['settings', 'mdi:tune-variant', 'Settings'], ['log', 'mdi:calendar-clock', 'Schedule'], ['sc', 'mdi:playlist-play', 'Shortcuts'], ['care', 'mdi:heart-outline', 'Care'], ['order', 'mdi:sort-numeric-ascending', 'Order'], ['drive', 'mdi:steering', 'Drive']]) {
      const b = el('button', 'tab'); b.title = nm; b.setAttribute('aria-label', nm); b.appendChild(icon(ic)); b.appendChild(el('span', null, nm));
      b.addEventListener('click', () => this._setTab(k)); tabs.appendChild(b); this._tabBtns[k] = b;
    }
    this._dnd = el('button', 'pill dnd'); this._dnd.appendChild(icon('mdi:weather-night')); this._dndT = el('span'); this._dnd.appendChild(this._dndT);
    this._dnd.addEventListener('click', () => this._more(this.e('switch', 'dnd'))); if (this._c.show_dnd) top.appendChild(this._dnd);
    const body = el('div', 'body'); P.appendChild(body);
    this._panes = {};
    for (const k of ['map', 'order', 'drive', 'settings', 'log', 'sc', 'care']) { const p = el('div', 'pane'); body.appendChild(p); this._panes[k] = p; }
    this._buildMap(this._panes.map);
    this._buildOrder(this._panes.order);
    this._buildDrive(this._panes.drive);
    this._buildSettings(this._panes.settings);
    this._buildCare(this._panes.care);
    this._buildLog(this._panes.log);
    this._buildSc(this._panes.sc);
    const pf = el('div', 'pfoot'); P.appendChild(pf);
    this._fL = el('span'); this._fR = el('span'); pf.appendChild(this._fL); pf.appendChild(this._fR);

    // bottom bar
    const bar = el('div', 'bar'); root.appendChild(bar);
    const sb = this._start = el('button', 'start'); this._startI = icon('mdi:play'); const ic = el('div', 'ic'); ic.appendChild(this._startI); sb.appendChild(ic);
    const stx = el('div'); this._startT = el('b'); this._startS = el('small'); stx.appendChild(this._startT); stx.appendChild(this._startS); sb.appendChild(stx);
    sb.addEventListener('click', () => this._startPause()); bar.appendChild(sb);
    const stop = el('button', 'circ'); stop.appendChild(icon('mdi:stop')); stop.addEventListener('click', () => this.call('vacuum', 'stop', { entity_id: this._c.entity })); bar.appendChild(stop);
    const home = el('button', 'circ'); home.appendChild(icon('mdi:home-import-outline')); home.addEventListener('click', () => this.call('vacuum', 'return_to_base', { entity_id: this._c.entity })); bar.appendChild(home);
    bar.appendChild(el('div', 'vsep'));
    const seg = this._seg = el('div', 'seg'); bar.appendChild(seg);
    this._modeBtns = MODES.map(([v, nm, ics]) => { const b = el('button'); b.title = nm; const ib = el('i', 'mi'); ics.forEach((x, k) => { const ic = icon(x); if (k === 1) ic.className = 'ar'; ib.appendChild(ic); }); b.appendChild(ib); b.appendChild(el('span', null, nm)); b.addEventListener('click', () => this._setSelect('cleaning_mode', v)); seg.appendChild(b); return { b, v }; });
    bar.appendChild(el('div', 'vsep'));
    const pair = el('div', 'seg pair'); bar.appendChild(pair);
    const mkc = (ic, cap) => { const b = el('button'); b.title = cap; const ii = icon(ic); b.appendChild(ii); const t = el('div'); t.style.cssText = 'text-align:left;line-height:1.15'; const c = el('small', null, cap); c.style.cssText = 'display:block;font-size:10px;opacity:.5'; const v = el('b', null, '-'); v.style.cssText = 'display:block;font-size:13px;font-weight:500'; t.appendChild(c); t.appendChild(v); b.appendChild(t); pair.appendChild(b); return { b, v }; };
    const sc = mkc('mdi:fan', 'Suction'); this._suc = sc.b; this._sucT = sc.v;
    sc.b.addEventListener('click', (ev) => { ev.stopPropagation(); this._haptic(); this._pickOpt(sc.b, SUCTION, this._sucCur, (v) => this._setSelect('suction_level', v)); });
    const rc = mkc('mdi:map-marker-path', 'Route'); this._rtB = rc.b; this._rtT = rc.v;
    rc.b.addEventListener('click', (ev) => { ev.stopPropagation(); const id = this.e('select', 'cleaning_route'), s = this.st(id), o = (s && s.attributes && s.attributes.options) || []; if (!s || !o.length || s.state === 'unavailable') { this._toast('Not available while the robot is busy'); return; } this._haptic(); this._pickOpt(rc.b, o.map((v) => [v, title(v)]), s.state, (v) => this.call('select', 'select_option', { entity_id: id, option: v })); });
    this._setTab(this._tab);
  }

  _setTab(k) {
    this._tab = k; this._panel.className = 'panel t-' + k;
    for (const t in this._tabBtns) { this._tabBtns[t].classList.toggle('on', t === k); this._panes[t].classList.toggle('on', t === k); }
    if (k === 'map') requestAnimationFrame(() => this._place());
    if (k === 'order' && !this._ordLoaded && this._ordS) this._loadOrder();
    if (k === 'sc' && !this._scLoaded && this._scS) this._loadSc();
    this._update();
  }

  _buildMap(p) {
    const mb = el('div', 'mapbox'); p.appendChild(mb);
    const hc = this._hc = document.createElement('hj-house-card');
    customElements.whenDefined('hj-house-card').then(() => { hc.setConfig(Object.assign({ plan: true, height: '100%', quality: 'low' }, this._c.house || {})); this._hcOk = true; if (this._h) hc.hass = this._h; });
    hc.addEventListener('hj-plan-view', () => requestAnimationFrame(() => this._place()));
    mb.appendChild(hc);
    const ov = this._ov = el('div', 'ovl'); mb.appendChild(ov);
    const NS = 'http://www.w3.org/2000/svg';
    this._svg = document.createElementNS(NS, 'svg'); ov.appendChild(this._svg);
    this._dock = el('div', 'dock'); this._dock.appendChild(icon('mdi:home-lightning-bolt')); ov.appendChild(this._dock);
    this._bot = el('div', 'bot'); ov.appendChild(this._bot);
    this._chips = {};
    for (const id in this._rooms) {
      const poly = document.createElementNS(NS, 'polygon'); this._svg.appendChild(poly);
      const c = el('button', 'chip', this._rooms[id].name);
      c.addEventListener('click', () => { this._haptic(); if (this._sel.has(+id)) this._sel.delete(+id); else this._sel.add(+id); this._update(); });
      ov.appendChild(c); this._chips[id] = { c, poly };
    }
    const side = el('div', 'side'); ov.appendChild(side);
    const rb = (ic, fn, t) => { const b = el('button', 'rb'); b.title = t; b.appendChild(icon(ic)); b.addEventListener('click', fn); side.appendChild(b); return b; };
    rb('mdi:select-all', () => { const all = Object.keys(this._rooms).map(Number); if (this._sel.size === all.length) this._sel.clear(); else all.forEach((i) => this._sel.add(i)); this._update(); }, 'Select all / none');
    rb('mdi:map-marker-radius-outline', () => this.call('vacuum', 'locate', { entity_id: this._c.entity }), 'Locate');
    this._rep = (() => { try { const v = +localStorage.getItem('hj-mova-rep'); return v >= 1 && v <= 3 ? v : 1; } catch (e) { return 1; } })();
    const rpb = this._repB = rb('mdi:repeat', () => { this._haptic(); this._rep = this._rep % 3 + 1; try { localStorage.setItem('hj-mova-rep', String(this._rep)); } catch (e) {} this._repUpd(); }, 'Clean passes');
    rpb.classList.add('rp'); this._repT = el('span', 'rpt'); rpb.appendChild(this._repT); this._repUpd();
    this._ro = new ResizeObserver(() => this._place()); this._ro.observe(mb);
  }

  _buildDrive(p) {
    const d = el('div', 'drive'); p.appendChild(d);
    const pad = el('div', 'pad'); d.appendChild(pad);
    const v = this._c.drive_speed || 200, rot = this._c.drive_rotation || 45;
    const mk = (cls, ic, r, vel) => {
      const b = el('button', cls); b.appendChild(icon(ic)); pad.appendChild(b);
      const send = () => this._h.callService('vacuum', 'send_command', { entity_id: this._c.entity, command: 'remote_control_move_step', params: { rotation: r, velocity: vel } }).catch((e) => this._toast((e && e.message) || 'Failed'));
      const stop = () => { clearInterval(b._iv); b._iv = null; b.classList.remove('on'); };
      b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); b.setPointerCapture(ev.pointerId); this._haptic(); b.classList.add('on'); send(); clearInterval(b._iv); b._iv = setInterval(send, 400); });
      b.addEventListener('pointerup', stop); b.addEventListener('pointercancel', stop); b.addEventListener('lostpointercapture', stop);
    };
    mk('u', 'mdi:chevron-up', 0, v); mk('d', 'mdi:chevron-down', 0, -v); mk('l', 'mdi:rotate-left', rot, 0); mk('r', 'mdi:rotate-right', -rot, 0);
    const c = el('button', 'c'); c.appendChild(icon('mdi:stop')); c.addEventListener('click', () => this.call('vacuum', 'stop', { entity_id: this._c.entity })); pad.appendChild(c);
    d.appendChild(el('div', 'hint', 'Hold an arrow to drive. The robot keeps moving in small steps while you hold.'));
  }

  _buildSettings(p) {
    const l = el('div', 'list'); p.appendChild(l); this._setRows = [];
    for (const [dom, suf, nm, ic] of SETTINGS) {
      const id = dom === 'dndtime' ? this.e('text', 'dnd_start') : dom === 'range' ? this.e('number', suf) : this.e(dom, suf); const r = el('div', 'row'); r.appendChild(icon(ic));
      const t = el('div', 't'); t.appendChild(el('div', null, nm)); r.appendChild(t); l.appendChild(r);
      let ctl;
      if (dom === 'switch') { ctl = el('button', 'tg'); ctl.addEventListener('click', () => this.call('switch', 'toggle', { entity_id: id })); }
      else if (dom === 'range') {
        ctl = el('div', 'rng'); const inp = el('input'); inp.type = 'range'; const val = el('span', 'rv'); ctl.appendChild(inp); ctl.appendChild(val); ctl._i = inp; ctl._v = val;
        inp.addEventListener('input', () => { val.textContent = inp.value; });
        inp.addEventListener('change', () => this.call('number', 'set_value', { entity_id: id, value: +inp.value }));
      }
      else if (dom === 'dndtime') {
        ctl = el('div', 'tm');
        const a = this._tb((v) => this.call('text', 'set_value', { entity_id: this.e('text', 'dnd_start'), value: v })), b = this._tb((v) => this.call('text', 'set_value', { entity_id: this.e('text', 'dnd_end'), value: v }));
        ctl.appendChild(a); ctl.appendChild(el('span', null, '–')); ctl.appendChild(b); ctl._a = a; ctl._b = b;
      }
      else if (dom === 'number') ctl = this._dd([], (v) => this.call('number', 'set_value', { entity_id: id, value: +v }));
      else ctl = this._dd([], (v) => this.call('select', 'select_option', { entity_id: id, option: v }));
      r.appendChild(ctl); this._setRows.push({ r, ctl, id, dom });
    }
    l.appendChild(el('div', 'sect', 'Maintenance'));
    const rr = el('div', 'row'); rr.appendChild(icon('mdi:restart'));
    const rt = el('div', 't'); rt.appendChild(el('div', null, 'Restart MOVA Local')); rt.appendChild(el('small', null, 'Reconnects the robot · about a minute')); rr.appendChild(rt);
    const rb = el('button', 'pill rst'); rb.appendChild(icon('mdi:restart')); rb.appendChild(el('span', null, 'Restart')); rr.appendChild(rb);
    rb.addEventListener('click', () => this._ask('Restart MOVA Local?', 'The app restarts and the robot reconnects in about a minute. A running clean keeps going on the robot.', 'Restart',
      () => this.call('hassio', 'addon_restart', { addon: this._c.addon || '08b661b4_mova_local' }).then(() => this._toast('MOVA Local is restarting')).catch((e) => this._toast('Restart failed: ' + (e && e.message || e)))));
    l.appendChild(rr);
  }

  // room cleaning order, read and written through the MOVA Local app (ingress)
  _buildOrder(p) {
    const w = el('div', 'list ordh'); p.appendChild(w);
    const hd = el('div', 'row'); hd.appendChild(icon('mdi:sort-numeric-ascending'));
    const t = el('div', 't'); t.appendChild(el('div', null, 'Room order')); this._ordS = el('small'); t.appendChild(this._ordS); hd.appendChild(t);
    const sv = this._ordSave = el('button', 'pill', 'Save'); sv.style.display = 'none'; sv.addEventListener('click', () => this._saveOrder()); hd.appendChild(sv);
    const rl = el('button', 'rb'); rl.appendChild(icon('mdi:refresh')); rl.addEventListener('click', () => this._loadOrder()); hd.appendChild(rl);
    w.appendChild(hd);
    this._ordL = el('div', 'list'); w.appendChild(this._ordL); this._ord = [];
  }
  async _mova(path, body) {
    const h = this._h;
    if (!this._ing) {
      const info = await h.callWS({ type: 'supervisor/api', endpoint: '/addons/' + (this._c.addon || '08b661b4_mova_local') + '/info', method: 'get' });
      this._ing = String(info.ingress_url || info.ingress_entry || '').replace(/\/$/, '');
      if (!this._ing) throw new Error('no ingress');
    }
    if (!this._ingT || Date.now() - this._ingT > 60000) {
      const s = await h.callWS({ type: 'supervisor/api', endpoint: '/ingress/session', method: 'post' });
      document.cookie = 'ingress_session=' + s.session + ';path=/api/hassio_ingress/;SameSite=Strict' + (location.protocol === 'https:' ? ';Secure' : '');
      this._ingT = Date.now();
    }
    const opt = { credentials: 'same-origin' };
    if (body) Object.assign(opt, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const r = await fetch(this._ing + path, opt);
    let d = null; try { d = await r.json(); } catch (e) { /* none */ }
    if (!r.ok) throw new Error((d && (d.error || d.message)) || ('HTTP ' + r.status));
    return d;
  }
  _loadOrder() {
    this._ordS.textContent = 'Loading…';
    this._mova('/api/rooms').then((d) => {
      this._ord = (d.order || []).map(Number); this._ordDirty = false; this._ordLoaded = !!d.map; this._renderOrder();
      this._ordS.textContent = !d.map ? 'No map from the robot yet' : (d.pending && d.pending.length) ? 'Waiting for the robot to confirm' : 'Order for a full clean';
      if (!d.map) this._ordL.appendChild(el('div', 'empty', 'MOVA Local reads the rooms from the robot\'s live map, which comes with the next clean (after an app or HA restart there is none until then). Tap \u21bb to check again.'));
    }).catch((e) => { this._ordS.textContent = 'Could not load: ' + e.message; });
  }
  _renderOrder() {
    const L = this._ordL; L.innerHTML = '';
    this._ord.forEach((id, i) => {
      const r = el('div', 'row'); r.appendChild(el('span', 'num', String(i + 1)));
      const t = el('div', 't'); t.appendChild(el('div', null, (ROOMS[id] && ROOMS[id][0]) || ('Room ' + id))); r.appendChild(t);
      for (const [ic, dlt] of [['mdi:chevron-up', -1], ['mdi:chevron-down', 1]]) {
        const b = el('button', 'rb'); b.appendChild(icon(ic)); const j = i + dlt;
        if (j < 0 || j >= this._ord.length) b.setAttribute('disabled', '');
        b.addEventListener('click', () => { const a = this._ord; [a[i], a[j]] = [a[j], a[i]]; this._ordDirty = true; this._renderOrder(); });
        r.appendChild(b);
      }
      L.appendChild(r);
    });
    this._ordSave.style.display = this._ordDirty ? '' : 'none';
  }
  _saveOrder() {
    const s = this.sv(this._c.entity);
    if (s === 'cleaning' || s === 'returning') { this._toast('Change the order while the robot is docked'); return; }
    this._haptic();
    this._mova('/api/rooms/order', { order: this._ord }).then(() => {
      this._toast('Room order saved'); this._ordDirty = false; this._renderOrder(); setTimeout(() => this._loadOrder(), 3000);
    }).catch((e) => this._toast('Save failed: ' + e.message));
  }

  _buildCare(p) {
    const l = el('div', 'list'); p.appendChild(l); this._careRows = [];
    for (const [suf, nm, ic, rs] of CARE) {
      const r = el('div', 'row'); r.appendChild(icon(ic));
      const t = el('div', 't'); t.appendChild(el('div', null, nm)); const sm = el('small'); t.appendChild(sm);
      const m = el('div', 'meter'); const bi = el('i'); m.appendChild(bi); t.appendChild(m); r.appendChild(t);
      const v = el('div', 'v'); r.appendChild(v); r.addEventListener('click', () => this._more(this.e('sensor', suf + '_left')));
      const rb = el('button', 'pill rst'); rb.appendChild(icon('mdi:restore')); const rt = el('span', null, 'Reset'); rb.appendChild(rt); r.appendChild(rb);
      rb.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this._ask('Reset ' + nm + '?', 'The remaining life counter goes back to 100%. Do this after replacing or cleaning the part.', 'Reset', () => this.press(rs).then(() => this._toast(nm + ' reset')));
      });
      l.appendChild(r); this._careRows.push({ suf, sm, bi, v, rb, rs });
    }
    p.appendChild(el('div', 'sect', 'Totals'));
    const tot = el('div', 'stats'); p.appendChild(tot);
    this._stats = ['cleaning_count', 'total_cleaned_area', 'total_cleaning_time'].map((k) => { const c = el('div', 'stat'); const b = el('b', null, '--'); const sm = el('small'); c.appendChild(b); c.appendChild(sm); tot.appendChild(c); return { k, b, sm }; });
    p.appendChild(el('div', 'sect', 'Recent cleans'));
    const lp = el('button', 'pill', 'Last cleaning path'); lp.style.margin = '0 0 10px'; lp.addEventListener('click', () => this._showPath(null, 'Last cleaning path')); p.appendChild(lp);
    this._hisL = el('div', 'list'); p.appendChild(this._hisL);
  }

  _buildLog(p) {
    const w = el('div', 'list'); p.appendChild(w);
    const hd = el('div', 'row'); hd.appendChild(icon('mdi:calendar-clock'));
    const t = el('div', 't'); t.appendChild(el('div', null, 'Schedules')); this._schS = el('small', null, 'Tap a schedule to edit it'); t.appendChild(this._schS); hd.appendChild(t);
    const add = el('button', 'pill'); add.appendChild(icon('mdi:plus')); add.appendChild(el('span', null, 'New')); add.addEventListener('click', () => this._editSched(null)); hd.appendChild(add);
    w.appendChild(hd);
    this._schL = el('div', 'list'); p.appendChild(this._schL);
  }
  _updSched() {
    const sc = this.st(this.e('sensor', 'schedules')), list = (sc && sc.attributes.schedules) || [];
    const key = JSON.stringify(list); if (key === this._schKey) return; this._schKey = key; this._schList = list;
    this._schL.innerHTML = '';
    if (!list.length) this._schL.appendChild(el('div', 'empty', 'No schedules yet'));
    for (const q of [...list].sort((a, b) => String(a.time).localeCompare(String(b.time)))) {
      const r = el('div', 'row sch'); r.appendChild(icon('mdi:alarm'));
      const t = el('div', 't'); t.appendChild(el('div', null, q.time || '--:--'));
      const d = q.days || [], days = !d.length ? 'Once' : d.length === 7 ? 'Every day' : [...d].sort().map((x) => DAYS[x] || x).join(' ');
      const S = q.settings || {};
      t.appendChild(el('small', null, [days, q.type === 'whole-house' ? 'Whole house' : title(q.type), CTYPE[S.clean_type] || title(S.clean_type), S.suction, S.route].filter(Boolean).join(' \u00b7 ')));
      r.appendChild(t);
      const tg = el('button', 'tg' + (q.enabled ? ' on' : ''));
      tg.addEventListener('click', (ev) => {
        ev.stopPropagation(); this._haptic(); const on = !q.enabled; tg.classList.toggle('on', on);
        this._mova('/api/extras/schedule_enable', { id: q.id, enabled: on }).then(() => this._toast('Schedule ' + (on ? 'on' : 'off')))
          .catch((e) => { tg.classList.toggle('on', !on); this._toast('Failed: ' + e.message); });
      });
      r.appendChild(tg);
      r.addEventListener('click', () => { if (q.type && q.type !== 'whole-house') { this._toast('Only whole-house schedules can be edited here'); return; } this._editSched(q); });
      this._schL.appendChild(r);
    }
  }
  _mkSchedDlg() {
    const md = this._schDlg = el('div', 'modal'); const dg = el('div', 'dlg sd'); md.appendChild(dg);
    this._schH = el('h3'); dg.appendChild(this._schH);
    const F = this._schF = {};
    const row = (lbl, ctl) => { const r = el('div', 'fr'); r.appendChild(el('span', null, lbl)); r.appendChild(ctl); dg.appendChild(r); return r; };
    F.time = this._tb(); row('Time', F.time);
    const dw = el('div', 'days'); F.dayB = DAYS.map((nm, i) => { const b = el('button', 'day', nm.slice(0, 2)); b.addEventListener('click', () => { if (F.days.has(i)) F.days.delete(i); else F.days.add(i); b.classList.toggle('on', F.days.has(i)); F.dayHint.textContent = F.days.size ? '' : 'No day picked = runs once'; }); dw.appendChild(b); return b; });
    row('Repeat', dw).classList.add('col'); F.dayHint = el('div', 'hint2'); dw.parentNode.appendChild(F.dayHint);
    const sel = (o) => this._dd(Object.keys(o).map((k) => [k, o[k]]));
    F.ct = sel(CT_N); row('Mode', F.ct);
    F.suc = sel(Object.assign({}, SUC_N)); row('Suction', F.suc);
    F.route = sel(ROUTE_N); row('Route', F.route);
    const wr = el('div', 'rng'); F.water = el('input'); F.water.type = 'range'; F.water.min = 1; F.water.max = 32; F.waterV = el('span', 'rv'); wr.appendChild(F.water); wr.appendChild(F.waterV);
    F.water.addEventListener('input', () => { F.waterV.textContent = F.water.value; }); row('Water', wr);
    F.times = sel({ 1: '1', 2: '2', 3: '3' }); row('Passes', F.times);
    F.en = el('button', 'tg'); F.en.addEventListener('click', () => F.en.classList.toggle('on')); row('Enabled', F.en);
    const mb = el('div', 'mb'); dg.appendChild(mb);
    F.del = el('button', 'pill del'); F.del.appendChild(icon('mdi:delete-outline'));
    const cn = el('button', 'pill', 'Cancel'), sv = el('button', 'pill go', 'Save');
    mb.appendChild(F.del); mb.appendChild(cn); mb.appendChild(sv);
    const close = () => md.classList.remove('on');
    cn.addEventListener('click', close); md.addEventListener('click', (e) => { if (e.target === md) close(); });
    F.del.addEventListener('click', () => {
      const q = this._schEdit; if (!q) return; close();
      this._ask('Delete the ' + q.time + ' schedule?', 'It is removed from the robot.', 'Delete', () => this._mova('/api/extras/schedule_delete', { id: q.id }).then(() => this._toast('Schedule deleted')).catch((e) => this._toast('Delete failed: ' + e.message)));
    });
    sv.addEventListener('click', () => {
      if (!/^\d\d:\d\d$/.test(F.time.value)) { this._toast('Pick a time'); return; }
      const q = this._schEdit;
      const body = { time: F.time.value, days: [...F.days].sort((a, b) => a - b), enabled: F.en.classList.contains('on'), kind: 'house', suction: +F.suc.value, route: +F.route.value, water: +F.water.value, clean_type: +F.ct.value, times: +F.times.value };
      if (q) body.id = q.id;
      if (!q && (this._schList || []).length >= 10) { this._toast('The robot keeps up to 10 schedules'); return; }
      this._haptic(); sv.setAttribute('disabled', '');
      this._mova('/api/extras/schedule', body).then(() => { close(); this._toast('Schedule saved'); })
        .catch((e) => this._toast('Save failed: ' + e.message)).then(() => sv.removeAttribute('disabled'));
    });
    this._root.appendChild(md);
    return md;
  }
  _editSched(q) {
    const md = this._schDlg || this._mkSchedDlg(), F = this._schF, S = (q && q.settings) || {};
    this._schEdit = q; this._schH.textContent = q ? 'Edit schedule' : 'New schedule';
    F.time.value = (q && q.time) || '10:00';
    F.days = new Set((q && q.days) || []); F.dayB.forEach((b, i) => b.classList.toggle('on', F.days.has(i))); F.dayHint.textContent = F.days.size ? '' : 'No day picked = runs once';
    F.ct.value = String(CT_KEY[S.clean_type] || 4);
    const lc = (v) => String(v || '').toLowerCase();
    let si = SUC_N.findIndex((n) => n.toLowerCase() === lc(S.suction)); if (si < 0) si = lc(S.suction) === 'strong' ? 2 : 1; F.suc.value = String(si);
    const rk = Object.keys(ROUTE_N).find((k) => ROUTE_N[k].toLowerCase() === lc(S.route)); F.route.value = rk || '1';
    F.water.value = String(S.water || 16); F.waterV.textContent = F.water.value;
    F.times.value = String(S.times || 1);
    F.en.classList.toggle('on', q ? !!q.enabled : true);
    F.del.style.display = q ? '' : 'none';
    md.classList.add('on');
  }
  // ------------------------------------------------------------------ shortcuts: saved multi-room cleans (MOVA Local /api/shortcuts)
  _buildSc(p) {
    const w = el('div', 'list'); p.appendChild(w);
    const hd = el('div', 'row'); hd.appendChild(icon('mdi:playlist-play'));
    const t = el('div', 't'); t.appendChild(el('div', null, 'Shortcuts')); this._scS = el('small', null, 'Tap to edit'); t.appendChild(this._scS); hd.appendChild(t);
    const add = el('button', 'pill'); add.appendChild(icon('mdi:plus')); add.appendChild(el('span', null, 'New')); add.addEventListener('click', () => this._editSc(null)); hd.appendChild(add);
    const rl = el('button', 'rb'); rl.appendChild(icon('mdi:refresh')); rl.addEventListener('click', () => this._loadSc()); hd.appendChild(rl);
    w.appendChild(hd);
    this._scL = el('div', 'list'); p.appendChild(this._scL); this._scList = [];
  }
  _loadSc() {
    tx(this._scS, 'Loading…');
    return this._mova('/api/shortcuts').then((d) => {
      this._scLoaded = true; this._scList = (d.shortcuts || []).filter((s) => s.id !== 25); this._scMax = d.max || 10; this._renderSc();
      tx(this._scS, this._scList.length + ' of ' + this._scMax + ' saved · tap to edit');
    }).catch((e) => tx(this._scS, 'Could not load: ' + e.message));
  }
  _renderSc() {
    const L = this._scL; L.innerHTML = '';
    if (!this._scList.length) L.appendChild(el('div', 'empty', 'No shortcuts yet. Tap New to save rooms with their own settings.'));
    for (const q of this._scList) {
      const r = el('div', 'row sch'); r.appendChild(icon(q.running ? 'mdi:play-circle' : 'mdi:playlist-play'));
      const t = el('div', 't'); t.appendChild(el('div', null, q.name || ('Shortcut ' + q.id)));
      const n = this._scInfo && this._scInfo[q.id]; t.appendChild(el('small', null, q.running ? 'Running' : n ? n + (n === 1 ? ' room' : ' rooms') : 'Tap to edit')); r.appendChild(t);
      const run = el('button', 'rb go'); run.title = 'Run'; run.appendChild(icon('mdi:play'));
      run.addEventListener('click', (ev) => { ev.stopPropagation(); this._runSc(q); }); r.appendChild(run);
      r.addEventListener('click', () => this._editSc(q));
      L.appendChild(r);
    }
  }
  _runSc(q) {
    const s = this.sv(this._c.entity);
    if (s === 'cleaning' || s === 'returning') { this._toast('The robot is busy'); return; }
    this._ask('Run "' + q.name + '"?', 'The robot starts this shortcut now.', 'Run', () => {
      this._haptic();
      this._mova('/api/shortcuts/run', { id: q.id }).then(() => this._toast('Started ' + q.name)).catch((e) => this._toast('Start failed: ' + e.message));
    }, false);
  }
  _scCtl(onPick) {
    const box = el('div', 'scc'), c = { box };
    const mk = (k, opts) => { const d = this._dd(opts, (v) => { if (onPick) onPick(k, v); }); box.appendChild(d); c[k] = d; };
    mk('ct', SC_CT); mk('suc', SC_SUC); mk('water', SC_WATER); mk('times', SC_TIMES); mk('route', SC_ROUTE);
    return c;
  }
  _mkScDlg() {
    const md = this._scDlg = el('div', 'modal'); const dg = el('div', 'dlg sd scd'); md.appendChild(dg);
    this._scH = el('h3'); dg.appendChild(this._scH);
    const F = this._scF = { rows: [] };
    const nr = el('div', 'fr'); nr.appendChild(el('span', null, 'Name')); F.name = el('input', 'tin'); F.name.maxLength = 32; F.name.placeholder = 'e.g. After dinner'; nr.appendChild(F.name); dg.appendChild(nr);
    F.note = el('div', 'hint2'); dg.appendChild(F.note);
    F.allS = el('div', 'sect', 'Set all selected rooms'); dg.appendChild(F.allS);
    F.all = this._scCtl((k, v) => { for (const r of F.rows) if (r.on) r.c[k].value = v; });
    F.allR = el('div', 'scr all'); F.allR.appendChild(F.all.box); dg.appendChild(F.allR);
    dg.appendChild(el('div', 'sect', 'Rooms · cleaning order'));
    F.list = el('div', 'sclist'); dg.appendChild(F.list);
    const mb = el('div', 'mb'); dg.appendChild(mb);
    F.del = el('button', 'pill del'); F.del.appendChild(icon('mdi:delete-outline'));
    const cn = el('button', 'pill', 'Cancel'); F.save = el('button', 'pill go', 'Save');
    mb.appendChild(F.del); mb.appendChild(cn); mb.appendChild(F.save);
    const close = () => md.classList.remove('on');
    cn.addEventListener('click', close); md.addEventListener('click', (e) => { if (e.target === md) close(); });
    F.del.addEventListener('click', () => {
      const q = this._scEdit; if (!q) return; close();
      this._ask('Delete "' + q.name + '"?', 'The shortcut is removed from the robot.', 'Delete', () => this._mova('/api/shortcuts/delete', { id: q.id, confirm: q.name })
        .then(() => { this._toast('Shortcut deleted'); setTimeout(() => this._loadSc(), 1500); })
        .catch((e) => this._toast('Delete failed: ' + e.message)));
    });
    F.save.addEventListener('click', () => this._saveSc(close));
    this._root.appendChild(md);
    return md;
  }
  _scRow(r) {
    const F = this._scF, re = r.el = el('div', 'scr' + (r.on ? '' : ' off')), hd = el('div', 'sch2');
    const tg = el('button', 'tg' + (r.on ? ' on' : '')); tg.addEventListener('click', () => { r.on = !r.on; tg.classList.toggle('on', r.on); re.classList.toggle('off', !r.on); });
    hd.appendChild(tg); hd.appendChild(el('b', null, r.name));
    for (const [ic, d] of [['mdi:chevron-up', -1], ['mdi:chevron-down', 1]]) {
      const b = el('button', 'rb'); b.appendChild(icon(ic));
      b.addEventListener('click', () => { const a = F.rows, i = a.indexOf(r), j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; this._scOrder(); });
      hd.appendChild(b);
    }
    re.appendChild(hd); r.c = this._scCtl(); re.appendChild(r.c.box);
    r.c.ct.value = r.ct; r.c.suc.value = r.suc; r.c.water.value = r.water; r.c.times.value = r.times; r.c.route.value = r.route;
    return re;
  }
  _scOrder() { const F = this._scF; for (const r of F.rows) F.list.appendChild(r.el); }
  async _editSc(q) {
    const md = this._scDlg || this._mkScDlg(), F = this._scF;
    this._scEdit = q; tx(this._scH, q ? 'Edit shortcut' : 'New shortcut'); F.name.value = q ? (q.name || '') : '';
    F.del.style.display = q ? '' : 'none'; F.list.innerHTML = ''; F.rows = []; F.locked = false; F.ready = false;
    F.note.textContent = 'Loading rooms…'; F.list.classList.remove('lock'); F.allS.style.display = F.allR.style.display = '';
    md.classList.add('on');
    try {
      const rd = await this._mova('/api/rooms');
      let rooms = (rd.rooms || []).filter((x) => !x.hidden); F.noMap = !rooms.length;
      if (F.noMap) { const cr = ((this.st(this.e('camera', 'map')) || {}).attributes || {}).rooms || {}; rooms = Object.values(cr).map((x) => ({ id: +x.room_id })).filter((x) => x.id > 0); }
      let items = null;
      if (q) {
        const t = await this._mova('/api/shortcuts/tasks', { id: q.id }), T = t.tasks || [];
        F.locked = T.length > 1 || T.some((st) => st.some((it) => it[0] < 0));
        items = T[0] || [];
        (this._scInfo = this._scInfo || {})[q.id] = T.reduce((n, st) => n + st.length, 0);
      }
      const byId = {}; for (const x of rooms) byId[x.id] = x;
      const nm = (id) => (ROOMS[id] && ROOMS[id][0]) || (byId[id] && byId[id].name) || ('Room ' + id);
      const hiOf = (x) => ((x && x.mop_water != null ? x.mop_water : 2) << 4) | ((x && x.mop_effect != null ? x.mop_effect : 2) << 8);
      const seen = new Set();
      if (items) for (const it of items) {
        if (it[0] < 0 || seen.has(it[0])) continue; seen.add(it[0]);
        F.rows.push({ id: it[0], name: nm(it[0]), on: true, suc: it[1], water: it[2], times: it[3], ct: it[4], route: (it[5] & 15) || 1, hi: it[5] & ~15, temp: it[6] || 0 });
      }
      const ord = (rd.order || []).map(Number), rest = rooms.map((x) => x.id).sort((a, b) => { const ia = ord.indexOf(a), ib = ord.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a - b; });
      for (const id of rest) {
        if (seen.has(id)) continue; const x = byId[id];
        const ct = x && x.mode != null && x.mode >= 0 && x.mode <= 3 ? x.mode : 2;
        F.rows.push({ id, name: nm(id), on: !q, suc: x && x.suction != null ? x.suction : 1, water: 16, times: x && x.times ? x.times : 1, ct, route: 1, hi: hiOf(x), temp: x && x.mop_temp ? 1 : 0 });
      }
      for (const r of F.rows) this._scRow(r);
      this._scOrder();
      F.all.ct.value = 2; F.all.suc.value = 1; F.all.water.value = 16; F.all.times.value = 1; F.all.route.value = 1;
      if (F.locked) {
        F.note.textContent = 'This shortcut has zones or several steps. Rename or delete it here; its rooms stay as they are.';
        F.list.classList.add('lock'); F.allS.style.display = F.allR.style.display = 'none';
      } else F.note.textContent = 'Switch on the rooms to clean, set each one, and order them with the arrows.' + (F.noMap ? ' Rooms come from the HA map for now (the app has no live map until the next clean).' : '');
      F.ready = true;
    } catch (e) { F.note.textContent = 'Could not load: ' + e.message; }
  }
  async _saveSc(close) {
    const F = this._scF, q = this._scEdit, name = F.name.value.trim();
    if (!F.ready) return;
    if (!name) { this._toast('Give the shortcut a name'); return; }
    const items = F.rows.filter((r) => r.on).map((r) => [r.id, +r.c.suc.value, +r.c.water.value, +r.c.times.value, +r.c.ct.value, (+r.c.route.value) | r.hi, r.temp]);
    if (!F.locked && !items.length) { this._toast('Switch on at least one room'); return; }
    if (!q && this._scList.length >= (this._scMax || 10)) { this._toast('The robot keeps up to ' + (this._scMax || 10) + ' shortcuts'); return; }
    this._haptic(); F.save.setAttribute('disabled', '');
    try {
      if (!q) await this._mova('/api/shortcuts/create', { name, tasks: [items] });
      else {
        if (!F.locked) await this._mova('/api/shortcuts/edit', { id: q.id, tasks: [items] });
        if (name !== q.name) { if (!F.locked) await new Promise((r) => setTimeout(r, 2300)); await this._mova('/api/shortcuts/rename', { id: q.id, name }); }
      }
      close(); this._toast('Shortcut saved');
      setTimeout(() => this._loadSc(), 1500);
    } catch (e) { this._toast('Save failed: ' + e.message); }
    F.save.removeAttribute('disabled');
  }
  _updHist() {
    const hs = this.st(this.e('sensor', 'cleaning_history')), HA = (hs && hs.attributes) || {};
    const key = JSON.stringify(HA) + [this.sv(this.e('sensor', 'cleaning_count')), this.sv(this.e('sensor', 'total_cleaned_area')), this.sv(this.e('sensor', 'total_cleaning_time'))].join();
    if (key === this._histKey) return; this._histKey = key;
    const cnt = this.sv(this.e('sensor', 'cleaning_count')), ar = parseFloat(this.sv(this.e('sensor', 'total_cleaned_area'))), mn = parseFloat(this.sv(this.e('sensor', 'total_cleaning_time')));
    const fd = this.sv(this.e('sensor', 'first_cleaning_date')), since = fd && !isNaN(new Date(fd)) ? 'since ' + new Date(fd).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    const V = { cleaning_count: [cnt && !isNaN(+cnt) ? (+cnt).toLocaleString() : '--', 'cleans ' + since], total_cleaned_area: [isNaN(ar) ? '--' : Math.round(ar).toLocaleString() + ' m\u00b2', 'cleaned'], total_cleaning_time: [isNaN(mn) ? '--' : Math.round(mn / 60).toLocaleString() + ' h', 'running time'] };
    for (const x of this._stats) { x.b.textContent = V[x.k][0]; x.sm.textContent = V[x.k][1]; }
    this._hisL.innerHTML = '';
    const rows = Object.keys(HA).filter((k) => HA[k] && typeof HA[k] === 'object' && HA[k].timestamp).map((k) => Object.assign({ k }, HA[k])).sort((a, b) => b.timestamp - a.timestamp);
    if (!rows.length) this._hisL.appendChild(el('div', 'empty', 'No history yet'));
    for (const h of rows) {
      const r = el('div', 'row'); r.appendChild(icon(h.completed ? 'mdi:check-circle-outline' : 'mdi:stop-circle-outline'));
      const dt = new Date(h.timestamp * 1000), lbl = isNaN(dt) ? h.k : dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', weekday: 'short' }) + ' ' + dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const t = el('div', 't'); t.appendChild(el('div', null, lbl)); t.appendChild(el('small', null, [h.cleaned_area, h.cleaning_time, h.cleanup_method].filter(Boolean).join(' \u00b7 '))); r.appendChild(t);
      r.appendChild(el('span', 'badge' + (h.completed ? ' on' : ' bad'), h.completed ? 'Done' : 'Stopped'));
      h._r = r; this._hisL.appendChild(r);
    }
    this._histPaths(rows);
  }
  // a record gets a path button when the app archived that run's path (matched by time to the app's own record list)
  async _histPaths(rows) {
    try {
      const g = await this._mova('/api/gallery'), hm = (g && g.history_maps) || [];
      for (const h of rows) {
        let best = null;
        for (const x of hm) { const d = Math.abs((x.time || 0) - h.timestamp); if (x.path && d <= 900 && (!best || d < best.d)) best = { d, n: x.n }; }
        if (!best || !h._r || h._r.querySelector('.pbtn')) continue;
        const b = el('button', 'rb pbtn'); b.appendChild(icon('mdi:map-marker-path'));
        const dt = new Date(h.timestamp * 1000);
        b.addEventListener('click', (ev) => { ev.stopPropagation(); this._showPath(best.n, isNaN(dt) ? 'Cleaning path' : dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })); });
        h._r.appendChild(b);
      }
    } catch (e) { /* app not reachable: no buttons */ }
  }
  async _showPath(n, title) {
    this._pmT.textContent = title; this._pmS.textContent = 'Loading...'; this._pmI.removeAttribute('src'); this._pm.classList.add('on');
    try {
      await this._mova('/api/gallery');
      const r = await fetch(this._ing + '/api/gallery/path_map' + (n == null ? '' : '?n=' + n), { credentials: 'same-origin' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const u = URL.createObjectURL(await r.blob());
      if (this._pmU) URL.revokeObjectURL(this._pmU);
      this._pmU = u; this._pmI.src = u; this._pmS.textContent = '';
    } catch (e) { this._pmS.textContent = 'No path available for this one yet'; }
  }

  // ------------------------------------------------------------------ actions
  _setSelect(suf, opt) {
    const id = this.e('select', suf), s = this.st(id);
    if (!s || s.state === 'unavailable') { this._toast('Not available while the robot is busy'); this._update(); return; }
    this.call('select', 'select_option', { entity_id: id, option: opt });
  }
  _startPause() {
    const s = this.sv(this._c.entity), ent = { entity_id: this._c.entity };
    if (s === 'cleaning' || s === 'returning') return this.call('vacuum', 'pause', ent);
    if (this._sel.size && s !== 'paused') {
      const seg = [...this._sel].sort((a, b) => a - b);
      return this.call('vacuum', 'send_command', Object.assign({}, ent, { command: 'clean_segment', params: { segments: seg, repeats: this._rep || 1 } })).then(() => { this._sel.clear(); this._update(); });
    }
    if ((this._rep || 1) > 1 && s !== 'paused') {
      const all = Object.keys(this._rooms || {}).map(Number).sort((a, b) => a - b);
      if (all.length) return this.call('vacuum', 'send_command', Object.assign({}, ent, { command: 'clean_segment', params: { segments: all, repeats: this._rep } }));
    }
    return this.call('vacuum', 'start', ent);
  }
  _rtUpd() { if (!this._rtT) return; const s = this.st(this.e('select', 'cleaning_route')), ok = !!s && s.state !== 'unavailable' && s.state !== 'unknown', vs = this.st(this._c.entity), v = ok ? s.state : String((vs && vs.attributes && vs.attributes.cleaning_route) || '').toLowerCase(); tx(this._rtT, v ? title(v) : '-'); if (this._rtB) this._rtB.classList.toggle('dis', !ok && !this._seg.classList.contains('dis')); }
  _repUpd() { if (this._repT) tx(this._repT, this._rep); if (this._repB) this._repB.title = 'Clean passes: ' + this._rep; }
  _knobAt(i) { const f = i / (SUCTION.length - 1) * 100; this._knob.style.left = f + '%'; this._fill.style.width = f + '%'; }

  // ------------------------------------------------------------------ state
  _update() {
    if (!this._h || !this._root) return;
    const vs = this.st(this._c.entity), A = (vs && vs.attributes) || {}, s = vs ? vs.state : 'unavailable';
    const detail = this.sv(this.e('sensor', 'state'));
    tx(this._sT, VSTATE[s] || title(s));
    this._rtUpd();
    const bat = parseFloat(this.sv(this.e('sensor', 'battery_level')));
    htm(this._sP, isNaN(bat) ? '' : Math.round(bat) + '<small>%</small>');
    this._batI.style.width = 'calc(' + (isNaN(bat) ? 0 : bat) + '% - 3px)';
    this._batI.style.background = bat < 20 ? '#e5483c' : bat < 40 ? '#f0a030' : '#3ccf5b';
    const chg = this.sv(this.e('sensor', 'charging_status')) === 'charging'; this._bat.classList.toggle('chg', chg);
    const err = this.sv(this.e('sensor', 'error')), hasErr = err && !['no_error', 'unknown', 'unavailable', 'none'].includes(err);
    const room = this.sv(this.e('sensor', 'current_room')), rAttr = (this.st(this.e('sensor', 'current_room')) || {}).attributes || {};
    const curId = rAttr.room_id || A.current_segment;
    const rName = curId && this._rooms[curId] ? this._rooms[curId].name : room;
    const mKey = String(A.cleaning_mode || this.sv(this.e('select', 'cleaning_mode')) || '').toLowerCase().replace(/ /g, '_'), mHit = MODES.find((q) => q[0] === mKey);
    const modeStr = mHit ? mHit[1] : title(mKey);
    const sucStr = A.suction_level || title(this.sv(this.e('select', 'suction_level')));
    const tail = hasErr ? title(err) : (s === 'cleaning' && rName ? title(detail) + ' · ' + rName : (s === 'docked' ? (chg ? 'Charging' : 'Ready') : title(detail)));
    tx(this._sub, [modeStr, sucStr ? sucStr + ' suction' : '', tail].filter(Boolean).join(' · '));

    for (const t of this._tanks) {
      const v = this.sv(t.id); let ok = v === 'installed' || v === 'normal' || v === 'ok';
      let lbl = ok ? 'OK' : v === undefined ? '--' : v === 'low_detergent' ? 'Low' : title(v);
      if (t.k === 'detergent_status') { if (this._detLow()) { ok = false; lbl = 'Low'; } else if (v === 'low_detergent') { ok = true; lbl = 'OK'; } }
      if (t.k === 'dust_bag_status' && /dust_bag_full|dust_box_full/.test(this.sv(this.e('sensor', 'error')) || '')) { ok = false; lbl = 'Full'; }
      tx(t.b, lbl); t.n.classList.toggle('bad', !ok && v !== undefined);
    }
    this._ring.className = 'ring' + (hasErr ? ' err' : (s === 'docked' || s === 'idle') ? '' : ' off');
    const busy = s === 'cleaning' || s === 'returning';
    for (const a of this._aBtns) { a.b.toggleAttribute('disabled', busy || !this.st(this.e('button', a.suf))); if (a.suf === 'manual_drying') a.b.classList.toggle('act', this._drying()); }
    this._stMain.classList.toggle('act', this._drying());
    tx(this._stSub, busy ? 'Most actions wait until the robot is back on the dock.' : this._drying() ? 'Drying the mop pads. Tap Dry mops to stop.' : 'Pick what the station should do.');

    // dnd
    const dnd = this.sv(this.e('switch', 'dnd'));
    tx(this._dndT, (this.sv(this.e('text', 'dnd_start')) || '--') + '–' + (this.sv(this.e('text', 'dnd_end')) || '--'));
    this._dnd.classList.toggle('off', dnd !== 'on');

    // start button
    const nRooms = Object.keys(this._rooms).length;
    if (busy) { this._startI.setAttribute('icon', 'mdi:pause'); tx(this._startT, 'Pause'); tx(this._startS, s === 'returning' ? 'Returning to dock' : (rName ? 'Now · ' + rName : 'Cleaning')); }
    else if (s === 'paused') { this._startI.setAttribute('icon', 'mdi:play'); tx(this._startT, 'Resume'); tx(this._startS, 'Continue the task'); }
    else { this._startI.setAttribute('icon', 'mdi:play'); tx(this._startT, 'Start'); tx(this._startS, this._sel.size ? this._sel.size + (this._sel.size > 1 ? ' rooms' : ' room') + ' selected' : 'Whole house · ' + nRooms + ' rooms'); }

    // mode + suction
    const ms = this.st(this.e('select', 'cleaning_mode')), mAvail = ms && ms.state !== 'unavailable';
    const mCur = mAvail ? ms.state : String(A.cleaning_mode || '').toLowerCase().replace(/ /g, '_');
    for (const m of this._modeBtns) m.b.classList.toggle('on', m.v === mCur);
    this._seg.classList.toggle('dis', !mAvail);
    const ss = this.st(this.e('select', 'suction_level')), sAvail = ss && ss.state !== 'unavailable';
    const sCur = sAvail ? ss.state : String(A.suction_level || '').toLowerCase().replace('silent', 'quiet');
    let si = SUCTION.findIndex((q) => q[0] === sCur); if (si < 0) si = 1;
    tx(this._sucT, SUCTION[si][1]);
    this._sucCur = SUCTION[si][0];
    this._suc.classList.toggle('dis', !!mAvail && (!sAvail || mCur === 'mopping'));
    this._suc.parentNode.classList.toggle('dis', !mAvail);

    // map footer
    if (this._tab === 'map') {
      const n = this._sel.size;
      htm(this._fL, '<b>' + (n ? n + ' selected' : nRooms + ' rooms') + '</b><span class="fh">' + (n ? ' · tap Start to clean' : ' · tap a room to clean it') + '</span>');
    } else if (this._tab === 'drive') htm(this._fL, 'Remote control');
    else if (this._tab === 'order') htm(this._fL, 'Room order for a full clean');
    else if (this._tab === 'settings') htm(this._fL, 'Some options lock while the robot is working');
    else if (this._tab === 'log') htm(this._fL, 'The robot runs schedules on its own');
    else if (this._tab === 'sc') htm(this._fL, 'Each room keeps its own settings');
    else htm(this._fL, 'Consumables and history');
    const area = this.sv(this.e('sensor', 'cleaned_area')), tm = this.sv(this.e('sensor', 'cleaning_time'));
    htm(this._fR, '<span class="fh">' + (busy ? 'This clean ' : 'Last clean ') + '</span><b>' + esc(area || '--') + ' m²</b> · ' + esc(tm || '--') + ' min');

    // settings + care
    for (const r of this._setRows) {
      const st = this.st(r.id); r.r.style.display = st ? '' : 'none'; if (!st) continue;
      const un = st.state === 'unavailable'; r.r.classList.toggle('dis', un);
      if (r.dom === 'switch') r.ctl.classList.toggle('on', st.state === 'on');
      else if (r.dom === 'range') {
        const A = st.attributes, i = r.ctl._i; i.min = A.min; i.max = A.max; i.step = A.step || 1;
        if (!un && this._root.activeElement !== i) { i.value = st.state; tx(r.ctl._v, Math.round(+st.state)); }
      }
      else if (r.dom === 'dndtime') {
        if (!this._mbk) { r.ctl._a.value = this.sv(this.e('text', 'dnd_start')) || ''; r.ctl._b.value = this.sv(this.e('text', 'dnd_end')) || ''; }
      }
      else if (r.dom === 'number') {
        r.r.style.display = un ? 'none' : '';
        const A = st.attributes, mn = +A.min, mx = +A.max, stp = +A.step || 1, key = [mn, mx, stp].join();
        if (r.ctl._o !== key) { const o = []; for (let x = mn; x <= mx + 1e-9; x += stp) { const v = String(+x.toFixed(2)); o.push([v, v]); } r.ctl._opts = o; r.ctl._o = key; }
        if (!un) r.ctl.value = String(+(+st.state).toFixed(2));
      }
      else {
        const opts = st.attributes.options || [];
        if (r.ctl._o !== opts.join()) { r.ctl._opts = opts.map((o) => [o, title(o)]); r.ctl._o = opts.join(); }
        if (!un) r.ctl.value = st.state;
      }
    }
    let anyStn = false;
    for (const x of this._stnBtns) { const st = this.st(this.e('button', x.suf)); const ok = !!st && st.state !== 'unavailable'; x.b.toggleAttribute('disabled', !ok); x.b.style.display = st ? '' : 'none'; anyStn = anyStn || ok; }
    this._stnNote.style.display = anyStn ? 'none' : '';
    if (this._tab === 'log') this._updSched();
    if (this._tab === 'care') this._updHist();
    {
      const prob = this.sv(this.e('binary_sensor', 'problem')) === 'on', showErr = hasErr || prob;
      this._errBox.style.display = showErr ? '' : 'none';
      if (showErr) { const es = this.st(this.e('sensor', 'error')); tx(this._errT, (es && es.attributes.description && es.attributes.description !== 'No error' ? es.attributes.description : title(err)) || 'Check the robot'); }
      for (const x of this._errBtns) { const st = this.st(this.e('button', x.suf)); x.b.style.display = st && st.state !== 'unavailable' ? '' : 'none'; }
      const sec = this.sv(this.e('sensor', 'second_clean_status')), runOn = s === 'cleaning' || s === 'paused';
      const vis = { skip_current_area: runOn, mop_again_dirty_areas: runOn && (!sec || sec === 'idle'), cancel_mop_again: !!sec && !['idle', 'unknown', 'unavailable'].includes(sec) };
      let anyRun = false;
      for (const x of this._runBtns) { const st = this.st(this.e('button', x.suf)); const v = !!vis[x.suf] && !!st && st.state !== 'unavailable'; x.b.style.display = v ? '' : 'none'; if (x.suf === 'skip_current_area') x.b.toggleAttribute('disabled', !(s === 'cleaning' && A.skip_area_available)); anyRun = anyRun || v; }
      this._runBox.style.display = anyRun ? '' : 'none';
    }
    for (const c of this._careRows) {
      const pct = parseFloat(this.sv(this.e('sensor', c.suf + '_left'))), hrs = parseFloat(this.sv(this.e('sensor', c.suf + '_time_left')));
      tx(c.v, isNaN(pct) ? '--' : Math.round(pct) + '%');
      c.bi.style.width = (isNaN(pct) ? 0 : pct) + '%'; c.bi.className = pct <= 10 ? 'e' : pct <= 20 ? 'w' : '';
      c.rb.style.display = this.st(this.e('button', c.rs)) ? '' : 'none';
      tx(c.sm, isNaN(hrs) ? '' : (hrs >= 48 ? Math.round(hrs / 24) + ' days left' : Math.round(hrs) + ' h left'));
    }

    // map overlay
    for (const id in this._chips) {
      const sel = this._sel.has(+id); this._chips[id].c.classList.toggle('sel', sel); this._chips[id].poly.classList.toggle('sel', sel);
      this._chips[id].c.classList.toggle('cur', busy && +id === +curId);
    }
    const done = (A.completed_segments || []).map(Number);
    for (const id in this._chips) this._chips[id].poly.classList.toggle('done', done.includes(+id) && !this._sel.has(+id));
    this._place();
  }

  // robot mm -> house cm
  _toHouse(x, y) { const f = this._xf; return [f.sx * y + f.ox, f.sz * x + f.oz]; }
  _place() {
    const hc = this._hc; if (!hc || !hc.planProject || this._tab !== 'map') return;
    const H = hc._house; const cam = this.st(this.e('camera', 'map')), CA = (cam && cam.attributes) || {};
    const pr = (X, Z, y) => hc.planProject(X, y || 0, Z);
    const t0 = pr(0, 0); if (!t0) return;
    const hr = {}; if (H && H.rooms) for (const q of H.rooms) hr[q.id] = q.rect;
    const rr = CA.rooms || {};
    for (const id in this._chips) {
      const R = this._rooms[id], ch = this._chips[id];
      let rect = R.house && hr[R.house];
      if (!rect && rr[id]) { const a = this._toHouse(rr[id].x0, rr[id].y0), b = this._toHouse(rr[id].x1, rr[id].y1); rect = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; }
      if (!rect) { ch.c.style.display = 'none'; continue; }
      const pts = [[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]].map((q) => pr(q[0], q[1], 3));
      ch.poly.setAttribute('points', pts.map((q) => q.x.toFixed(1) + ',' + q.y.toFixed(1)).join(' '));
      const at = R.at || [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2]; const c = pr(at[0], at[1], 3);
      ch.c.style.display = ''; ch.c.style.left = c.x + 'px'; ch.c.style.top = c.y + 'px';
    }
    const vp = CA.vacuum_position, cp = CA.charger_position;
    if (cp) { const q = this._toHouse(cp.x, cp.y), c = pr(q[0], q[1], 3); this._dock.style.display = ''; this._dock.style.left = c.x + 'px'; this._dock.style.top = c.y + 'px'; } else this._dock.style.display = 'none';
    const docked = this.sv(this._c.entity) === 'docked';
    if (vp && !docked) { const q = this._toHouse(vp.x, vp.y), c = pr(q[0], q[1], 3); this._bot.style.display = ''; this._bot.style.left = c.x + 'px'; this._bot.style.top = c.y + 'px'; } else this._bot.style.display = 'none';
  }
}
customElements.define('hj-mova-card', HjMovaCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'hj-mova-card', name: 'hj MOVA card', description: 'Robot vacuum dashboard with 3D floor plan' });

// ---------- hj-mova-mini: compact home-view card (same entities, opens the vacuum view) ----------
const MINI_CSS = `
:host{display:block;container-type:inline-size;--tx:var(--primary-text-color);--tx2:var(--secondary-text-color);--raised-sm:var(--nm-raised-sm,inset 0 1px 0 rgba(255,255,255,.35),0 3px 10px rgba(0,0,0,.18));--inset:var(--nm-inset,inset 0 1px 2px rgba(0,0,0,.18));--sc:#8a8f98}
ha-card{padding:12px 14px;cursor:pointer;overflow:hidden;position:relative}
.w{display:flex;align-items:center;gap:12px}
.pic{flex:0 0 auto;position:relative;width:72px;height:72px;display:flex;align-items:center;justify-content:center}
.pic img{position:relative;max-width:100%;max-height:100%;opacity:0;transition:opacity .4s;filter:drop-shadow(0 6px 10px rgba(0,0,0,.25))}
.pic img.ok{opacity:1}
.glow{position:absolute;inset:6px;border-radius:50%;background:radial-gradient(circle,rgb(from var(--sc) r g b / .45) 0%,transparent 70%);opacity:.0;transition:opacity .4s}
.run .glow{opacity:1;animation:pl 2.4s ease-in-out infinite}
@keyframes pl{0%,100%{transform:scale(.85);opacity:.55}50%{transform:scale(1.1);opacity:1}}
.t{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:6px}
.nm{max-width:100%;font-size:16px;font-weight:600;color:var(--tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chip{display:inline-flex;align-items:center;gap:5px;padding:2px 9px 2px 7px;border-radius:999px;font-size:11.5px;font-weight:600;color:var(--sc);background:rgb(from var(--sc) r g b / .14);white-space:nowrap}
.chip i{width:7px;height:7px;border-radius:50%;background:var(--sc)}
.run .chip i{animation:bl 1.2s ease-in-out infinite}
@keyframes bl{50%{opacity:.25}}
.chip ha-icon{display:none;--mdc-icon-size:13px}
.dry .chip ha-icon{display:inline-flex;animation:sp 2s linear infinite}
.dry .chip i{display:none}
.dry .glow{animation-duration:4s}
.sub{font-size:12.5px;color:var(--tx2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;align-self:start}
.bat{flex:0 0 auto;position:relative;width:44px;height:44px}
.bat svg{width:100%;height:100%;transform:rotate(-90deg)}
.bat circle{fill:none;stroke-width:3.2}
.bat .tr{stroke:rgba(128,128,128,.22)}
.bat .fg{stroke:var(--bc,#2fae7a);stroke-linecap:round;stroke-dasharray:97.4;transition:stroke-dashoffset .6s}
.bat span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:11.5px;font-weight:700;color:var(--tx)}
.bat ha-icon{position:absolute;top:-4px;right:-4px;--mdc-icon-size:14px;color:#2fae7a;display:none}
.chg .bat ha-icon{display:block}
.bar{height:5px;border-radius:3px;background:rgba(128,128,128,.2);box-shadow:var(--inset);margin:10px 0 2px;overflow:hidden;display:none}
.bar span{display:block;height:100%;width:0;border-radius:3px;background:linear-gradient(90deg,rgb(from var(--sc) r g b / .6),var(--sc));transition:width .6s}
.prog .bar{display:block}
.foot{display:flex;align-items:center;gap:6px;margin-top:10px}
.pl{display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 9px;border-radius:999px;font-size:11.5px;color:var(--tx2);box-shadow:var(--inset);white-space:nowrap}
.pl ha-icon{--mdc-icon-size:15px}
.pl em{font-style:normal;font-weight:600}
.pl.warn{color:#e5484d}.pl.act{color:#e5484d}
.pl.act ha-icon{animation:sp 2s linear infinite}
@keyframes sp{to{transform:rotate(360deg)}}
.btns{flex:0 0 auto;display:flex;gap:8px}
.b{width:40px;height:40px;border-radius:50%;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;background:var(--ha-card-background,var(--card-background-color));color:var(--tx);box-shadow:var(--raised-sm);transition:transform .15s,opacity .2s;padding:0}
.b:active{transform:scale(.92)}
.b ha-icon{--mdc-icon-size:20px}
.b.go{color:#fff;background:var(--sc)}
.b[disabled]{opacity:.35;pointer-events:none}
@container (max-width:340px){.pl em{display:none}}
`;
const MINI_COL = { drying: '#f97316', cleaning: '#2f7bf6', returning: '#f5a524', paused: '#a78bfa', docked: '#2fae7a', idle: '#8a8f98', error: '#e5484d', unavailable: '#8a8f98' };
class HjMovaMini extends HTMLElement {
  setConfig(c) {
    this._c = Object.assign({ entity: 'vacuum.dreame_r2473', name: 'Vacuum', path: '/lovelace/vacuum' }, c);
    this._p = this._c.prefix || this._c.entity.split('.')[1];
  }
  getCardSize() { return 3; }
  getGridOptions() { return { columns: 12, rows: 'auto', min_columns: 6 }; }
  st(id) { return this._h && this._h.states[id]; }
  sn(suf) { return this.st(`sensor.${this._p}_${suf}`); }
  set hass(h) { this._h = h; if (!this._r) this._build(); this._upd(); }
  _haptic() { this.dispatchEvent(new CustomEvent('haptic', { detail: 'light', bubbles: true, composed: true })); }
  _call(svc) { this._haptic(); this._h.callService('vacuum', svc, { entity_id: this._c.entity }); }
  _build() {
    const r = this._r = this.attachShadow({ mode: 'open' });
    r.innerHTML = `<style>${MINI_CSS}</style><ha-card><div class="w">
      <div class="pic"><div class="glow"></div><img alt=""></div>
      <div class="t"><span class="nm"></span><span class="chip"><i></i><ha-icon icon="mdi:fan"></ha-icon><b></b></span></div>
      <div class="bat"><svg viewBox="0 0 36 36"><circle class="tr" cx="18" cy="18" r="15.5"/><circle class="fg" cx="18" cy="18" r="15.5"/></svg><span></span><ha-icon icon="mdi:lightning-bolt"></ha-icon></div>
      <div class="btns"><button class="b home" title="Return home"><ha-icon icon="mdi:home-import-outline"></ha-icon></button><button class="b go"><ha-icon></ha-icon></button></div>
      </div></ha-card>`;
    const q = (s) => r.querySelector(s);
    this.$ = { card: q('ha-card'), w: q('.w'), img: q('img'), nm: q('.nm'), chip: q('.chip b'), sub: q('.sub'), bt: q('.bat span'), bf: q('.bat .fg'), bar: q('.bar span'), det: q('.det'), bag: q('.bag'), dry: q('.dry'), go: q('.go'), gi: q('.go ha-icon'), home: q('.home') };
    const im = this.$.img; cutout(this._c.image || IMG).then((u) => { im.src = u; im.classList.add('ok'); }).catch(() => { im.src = this._c.image || IMG; im.classList.add('ok'); });
    this.$.go.addEventListener('click', (e) => { e.stopPropagation(); const s = (this.st(this._c.entity) || {}).state; this._call(s === 'cleaning' ? 'pause' : 'start'); });
    this.$.home.addEventListener('click', (e) => { e.stopPropagation(); this._call('return_to_base'); });
    this.$.card.addEventListener('click', () => { this._haptic(); history.pushState(null, '', this._c.path); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); });
  }
  _upd() {
    const $ = this.$, v = this.st(this._c.entity); if (!v) return;
    const s = v.state, A = v.attributes, det = (this.sn('state') || {}).state || '';
    const chg = (this.sn('charging_status') || {}).state === 'charging';
    const base = (this.sn('self_wash_base_status') || {}).state || '';
    const drying = base === 'drying' || det === 'drying';
    const err = this.sn('error'), errOn = s === 'error' || (err && err.state && !['no_error', 'unavailable', 'unknown'].includes(err.state));
    const dryOn = !errOn && s === 'docked' && drying;
    const col = errOn ? MINI_COL.error : dryOn ? MINI_COL.drying : (MINI_COL[s] || MINI_COL.idle);
    if (this._col !== col) { this._col = col; this.style.setProperty('--sc', col); }
    const run = s === 'cleaning' || s === 'returning';
    const cls = (run || dryOn ? 'run ' : '') + (dryOn ? 'dry ' : '') + (chg ? 'chg' : '');
    if (this._cls !== cls) { this._cls = cls; $.card.className = cls; }
    tx($.nm, this._c.name);
    let chip = VSTATE[s] || title(s);
    if (errOn) chip = 'Error'; else if (s === 'docked') { const dp = parseFloat((this.sn('drying_progress') || {}).state); chip = drying ? (isNaN(dp) ? 'Drying' : `Drying ${Math.round(dp)}%`) : chg ? 'Charging' : 'Docked'; }
    else if (s === 'cleaning' && det && det !== 'cleaning') chip = title(det);
    tx($.chip, chip);
    const b = parseFloat((this.sn('battery_level') || {}).state); const bn = isNaN(b) ? 0 : Math.max(0, Math.min(100, b));
    tx($.bt, isNaN(b) ? '–' : Math.round(b) + '%');
    const off = (97.4 * (1 - bn / 100)).toFixed(1); if ($.bf._o !== off) { $.bf._o = off; $.bf.style.strokeDashoffset = off; }
    const bc = bn <= 20 ? '#e5484d' : bn <= 40 ? '#f5a524' : '#2fae7a'; if ($.bf._c !== bc) { $.bf._c = bc; $.bf.style.stroke = bc; }
    const gi = s === 'cleaning' ? 'mdi:pause' : 'mdi:play'; if ($.gi._i !== gi) { $.gi._i = gi; $.gi.setAttribute('icon', gi); }
    $.go.title = s === 'cleaning' ? 'Pause' : s === 'paused' ? 'Resume' : 'Start';
    $.go.toggleAttribute('disabled', s === 'unavailable'); $.home.toggleAttribute('disabled', s === 'docked' || s === 'unavailable');
  }
  _pill(e, show, text, warn, act) {
    const k = (show ? 1 : 0) + '|' + text + '|' + !!warn + '|' + !!act; if (e._k === k) return; e._k = k;
    e.style.display = show ? '' : 'none'; tx(e.querySelector('em'), text); e.classList.toggle('warn', !!warn); e.classList.toggle('act', !!act);
  }
}
customElements.define('hj-mova-mini', HjMovaMini);
window.customCards.push({ type: 'hj-mova-mini', name: 'hj MOVA mini', description: 'Compact vacuum card for the home view' });
})();
