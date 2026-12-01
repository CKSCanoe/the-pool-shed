// v1.121: text typed by people outside Pool Bros (customers on a proposal, web-shop buyers, suppliers on their link)
// is stored as plain text. "<" and ">" become the look-alike "‹" and "›", so a name or note can never turn into HTML or
// script on a staff screen, whichever screen shows it. Staff screens also escape what they show (defence in depth).
export const plain=v=>(v==null?'':String(v)).replace(/</g,'‹').replace(/>/g,'›').trim();
