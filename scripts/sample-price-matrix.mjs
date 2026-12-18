// A made-up supplier price matrix for the v1.173 price list tests, in the same layout as a supplier's account matrix:
// invented codes and prices, never a real price list. sampleMatrix() returns the .xlsx file's bytes.
import zlib from 'node:zlib';
// ---- A tiny .xlsx writer: shared strings, numbers, formulas; one part stored, the rest deflated.
function crc32(buf){let c,t=crc32.t||(crc32.t=Array.from({length:256},(_,n)=>{c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;return c>>>0}));let x=0xFFFFFFFF;for(const b of buf)x=t[(x^b)&0xFF]^(x>>>8);return (x^0xFFFFFFFF)>>>0}
function zip(files){const locals=[],central=[];let off=0;files.forEach(([name,text],i)=>{const raw=Buffer.from(text,'utf8'),store=i===0,data=store?raw:zlib.deflateRawSync(raw),nm=Buffer.from(name);const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(store?0:8,8);h.writeUInt32LE(crc32(raw),14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(raw.length,22);h.writeUInt16LE(nm.length,26);locals.push(h,nm,data);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(store?0:8,10);c.writeUInt32LE(crc32(raw),16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(raw.length,24);c.writeUInt16LE(nm.length,28);c.writeUInt32LE(off,42);central.push(c,nm);off+=30+nm.length+data.length});
  const cd=Buffer.concat(central),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(files.length,8);e.writeUInt16LE(files.length,10);e.writeUInt32LE(cd.length,12);e.writeUInt32LE(off,16);return Buffer.concat([...locals,cd,e])}
function xlsx(sheets){const ss=[],si=v=>{let i=ss.indexOf(v);if(i<0){ss.push(v);i=ss.length-1}return i},x=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
  const parts=sheets.map(([name,cells])=>{const rows={};Object.entries(cells).forEach(([ref,val])=>{const r=Number(ref.match(/\d+/)[0]);(rows[r]=rows[r]||[]).push([ref,val])});
    return '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+Object.keys(rows).sort((a,b)=>a-b).map(r=>'<row r="'+r+'">'+rows[r].map(([ref,val])=>{const o=val&&typeof val==='object'?val:{v:val},f=o.f?'<f>'+x(o.f)+'</f>':'';return typeof o.v==='number'?'<c r="'+ref+'">'+f+'<v>'+o.v+'</v></c>':'<c r="'+ref+'" t="s">'+f+'<v>'+si(String(o.v))+'</v></c>'}).join('')+'</row>').join('')+'</sheetData></worksheet>'});
  return zip([['[Content_Types].xml','<?xml version="1.0"?><Types/>'],['xl/workbook.xml','<?xml version="1.0"?><workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheets.map(([n],i)=>'<sheet name="'+x(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'],['xl/_rels/workbook.xml.rels','<?xml version="1.0"?><Relationships>'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="ws" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'</Relationships>'],
    ...parts.map((p,i)=>['xl/worksheets/sheet'+(i+1)+'.xml',p]),['xl/sharedStrings.xml','<?xml version="1.0"?><sst>'+ss.map(s=>'<si><t xml:space="preserve">'+x(s)+'</t></si>').join('')+'</sst>']])}

// ---- The made-up matrix: account sheet, coded sheet with ready-made sizes (one row deliberately wrong), liners, winter, a size-table cover.
export const acct={B2:'Account No.',C2:'SAMPLE-1',B3:'Name',C3:'Sample Pools',B5:'Cat.',C5:'D',D5:40,C6:'N',D6:60,C7:'P',D7:50,C8:'T',D8:60};
const covers={B1:'Certikin 2026',C8:'Code',D8:'Cat.',E8:'Item',F8:'RRP/m² ',G8:'Disc. %',H8:'Trade/m²',T8:20,U8:'x',V8:10,W8:24,X8:'x',Y8:12,T10:19,W10:27,
  B12:'SAMPLE FLOATING',C12:'QAFC1',D12:'N',E12:'Sample bubble 400',F12:10,G12:60,H12:4,J12:0,T12:76,W12:108,
  C13:'QAFC2',D13:'N',E13:'Sample bubble 500',F13:20,G13:60,H13:8,T13:152,W13:{v:108,f:'W10*$H$12'},
  C14:'QATX6',D14:'N',E14:'Sample foam 6mm',F14:30,G14:60,H14:12,T14:228,W14:324,
  B20:'SAMPLE ROLLERS',C20:'QARL1',D20:'P',E20:'Sample reel',F20:500,G20:50,H20:250,J20:'Includes straps',
  C21:'QARL2',D21:'P',E21:'Sample reel large',F21:600,G21:50,H21:300,C22:'QAACC',D22:'D',E22:'Sample strap kit',F22:100,G22:40,H22:60};
const liners={B1:'Certikin 2026',J7:'Discount Category T',T7:'SURCHARGES:',J9:'Plain',L9:'Plain + Tile',K10:'30thou',M10:'30thou',T10:'Liners with a surface area (based on length x width) of less than 15m2 + £150.00 Nett',
  D11:'Retail / m2',K11:50,M11:60,D12:'Disc %',K12:60,M12:60,T14:'For Endless Pool Liners less than 15m2 + £80.00 Nett'};
const winter={J7:'Cat. N',D10:'Retail',J9:'Maple',K9:'Criss Cross',J10:20,K10:25,H16:{v:24.5,f:'((D16+2)*(F16+2))/9/1.194'},D33:"4' Radius",J29:'Winter Debris (R.End)'};
const walu={H3:'Sample Retail Pricing',I5:'18 x 9',J5:'20 x 10',H6:'Starlight',I6:{v:1200,f:'(I13*20)*(1-A1)'},J6:{v:1440,f:'(I13*24)*(1-A1)'},K11:'Discount Group P  (50%)',H12:'Retail Per m²',H13:'Starlight',I13:120,H14:'Ladder Cut Out - Per Pair',I14:200};
export function sampleMatrix(){return xlsx([['Acct, Info.',acct],['Covers, Rollers, Accessories',covers],['Liners',liners],['Winter',winter],['Walu Saftey Covers',walu]])}
export {xlsx};
