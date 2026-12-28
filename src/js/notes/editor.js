  // Plain text as literal lines; with paste, a line that is a whole valid
  // diagram token becomes a diagram (copying between notes).
  function nbFromPlain(txt, paste, marks){
    const m = marks || {};
    return String(txt).replace(/\r\n?/g, '\n').replace(/\u2063/g, '').split('\n').map(l=>{
      const dg = paste && l.slice(0, 8)==='[diagram' ? nbParseDiagram(l) : null;
      return dg ? { t:'dg', dg } : { t:'p', runs: l ? [nbRun(l, m.b, m.i, m.u, m.c, m.l)] : [] };
    });
  }
  // Is the editor's DOM what nbRenderBlocks would draw (blocks of text,
  // b/i/u, a word link's <a> and one color span deep, our islands)? Only a non-canonical DOM
  // is redrawn.
  function nbInlineOk(n, tags){
    for(let c = n.firstChild; c; c = c.nextSibling){
      if(c.nodeType===3) continue;
      if(c.nodeType!==1) return false;
      const tg = c.tagName;
      if(tg==='SPAN'){ if(c.attributes.length!==1 || !/^nb-c-[GRBYOPKLN]$/.test(c.getAttribute('class') || '')) return false; }
      else if(tg==='A'){ if(c.attributes.length!==2 || c.getAttribute('class')!=='nb-wl' || !NB_WL_REF.test(c.getAttribute('data-l') || '')) return false; }
      else if((tg!=='B' && tg!=='I' && tg!=='U') || c.attributes.length) return false;
      if(tags.indexOf(tg) >= 0 || !c.firstChild) return false;
      if(!nbInlineOk(c, tags.concat(tg))) return false;
    }
    return true;
  }
  function nbCanonical(root){
    let n = 0;
    if(!root.firstChild) return false;
    for(let c = root.firstChild; c; c = c.nextSibling){
      if(c.nodeType!==1 || c.tagName!=='DIV') return false;
      const t = c.getAttribute('data-b');
      if(t==='dg'){ if(!nbDgData.has(c)) return false; n = 0; continue; }
      if(t==='hr'){ if(!nbHrEls.has(c)) return false; n = 0; continue; }
      if(t!=='p' && t!=='h' && t!=='li' && t!=='ol') return false;
      const lv = c.getAttribute('data-lv');
      if(lv!=null && (t!=='h' || !/^[234]$/.test(lv))) return false;
      if(c.attributes.length!==1 + (t==='ol' ? 1 : 0) + (lv!=null ? 1 : 0)) return false;
      if(t==='ol'){ n++; if(c.getAttribute('data-n')!==String(n)) return false; } else n = 0;
      const f = c.firstChild;
      if(!f) return false;
      if(f.nodeName==='BR'){ if(f.nextSibling) return false; continue; }
      if(!nbInlineOk(c, [])) return false;
      if(!c.textContent) return false;           // only empty inline elements: needs its <br>
    }
    return true;
  }

  // ---- edits on the model (B = blocks, mutated; each returns the caret) ----
  function nbDelete(B, s, e){
    if(nbCmp(s, e) >= 0) return s;
    const a = B[s.k], z = B[e.k];
    if(s.k===e.k){
      if(nbIsl(a)){ B.splice(s.k, 1); if(!B.length) B.push({ t:'p', runs:[] }); return nbClampPos(B, { k:s.k, o:0 }); }
      a.runs = nbConcat(nbSlice(a.runs, 0, s.o), nbSlice(a.runs, e.o, Infinity));
      return s;
    }
    const L = nbIsl(a) ? (s.o > 0 ? a : null) : nbWithRuns(a, nbSlice(a.runs, 0, s.o));
    const R = nbIsl(z) ? (e.o > 0 ? null : z) : nbWithRuns(z, nbSlice(z.runs, e.o, Infinity));
    let mid, pos;
    if(L && R && !nbIsl(L) && !nbIsl(R)){ mid = [nbWithRuns(L, nbConcat(L.runs, R.runs))]; pos = { k:s.k, o:s.o }; }
    else {
      mid = [L, R].filter(Boolean);
      pos = !L ? { k:s.k, o:0 } : (nbIsl(L) ? (R ? { k:s.k+1, o:0 } : { k:s.k, o:1 }) : { k:s.k, o:s.o });
    }
    B.splice(s.k, e.k - s.k + 1, ...mid);
    if(!B.length){ B.push({ t:'p', runs:[] }); pos = { k:0, o:0 }; }
    return nbClampPos(B, pos);
  }
  // Puts fragment blocks at p: the first merges into the text before the
  // caret, the text after the caret joins the last; islands stay whole,
  // with a line after a trailing island for the caret.
  function nbInsert(B, p, frag){
    if(!frag.length) return p;
    frag = frag.map(nbCopyBlock);
    const cur = B[p.k];
    if(nbIsl(cur)){
      const at = p.o > 0 ? p.k+1 : p.k;
      B.splice(at, 0, ...frag);
      return { k:at+frag.length-1, o:nbBlockLen(frag[frag.length-1]) };
    }
    const L = nbSlice(cur.runs, 0, p.o), R = nbSlice(cur.runs, p.o, Infinity);
    const out = [], f0 = frag[0];
    if(!nbIsl(f0)) out.push(nbWithRuns((L.length || frag.length===1) ? cur : f0, nbConcat(L, f0.runs)));
    else { if(L.length) out.push(nbWithRuns(cur, L)); out.push(f0); }
    for(let i=1; i<frag.length; i++) out.push(frag[i]);
    const last = out[out.length-1];
    let pos;
    if(!nbIsl(last)){
      pos = { k:p.k+out.length-1, o:nbRunsLen(last.runs) };
      last.runs = nbConcat(last.runs, R);
    } else {
      out.push(R.length ? nbWithRuns(cur, R) : { t:'p', runs:R });
      pos = { k:p.k+out.length-1, o:0 };
    }
    B.splice(p.k, 1, ...out);
    return pos;
  }
  // Enter: a heading continues as a paragraph, a list as the same list; an
  // empty list item leaves the list.
  function nbSplit(B, p){
    const b = B[p.k];
    if(nbIsl(b)){
      const at = p.o > 0 ? p.k+1 : p.k;
      B.splice(at, 0, { t:'p', runs:[] });
      return p.o > 0 ? { k:at, o:0 } : { k:at+1, o:0 };
    }
    const len = nbRunsLen(b.runs);
    if((b.t==='li' || b.t==='ol') && !len){ b.t = 'p'; return p; }
    if(p.o===0 && len){ B.splice(p.k, 0, { t: b.t==='h' ? 'p' : b.t, runs:[] }); return { k:p.k+1, o:0 }; }
    const R = nbSlice(b.runs, p.o, Infinity);
    b.runs = nbSlice(b.runs, 0, p.o);
    B.splice(p.k+1, 0, { t: b.t==='h' ? 'p' : b.t, runs:R });
    return { k:p.k+1, o:0 };
  }
  function nbJoin(B, p, dir){
    const b = B[p.k];
    if(dir < 0){
      if(nbIsl(b) && p.o > 0){ B.splice(p.k, 1); if(!B.length) B.push({ t:'p', runs:[] }); return nbClampPos(B, { k:p.k, o:0 }); }
      if(!nbIsl(b) && p.o > 0) return false;
      if(b.t==='h' || b.t==='li' || b.t==='ol'){ nbSetT(b, 'p'); return p; }      // the start of a list item or heading: back to a paragraph
      if(p.k===0) return false;
      const pv = B[p.k-1];
      if(nbIsl(pv)){ B.splice(p.k-1, 1); return { k:p.k-1, o:0 }; }       // the diagram (or divider line) before it goes
      if(nbIsl(b)){
        if(!nbRunsLen(pv.runs)){ B.splice(p.k-1, 1); return { k:p.k-1, o:0 }; }
        return { k:p.k-1, o:nbRunsLen(pv.runs) };
      }
      const pos = { k:p.k-1, o:nbRunsLen(pv.runs) };
      pv.runs = nbConcat(pv.runs, b.runs);
      B.splice(p.k, 1);
      return pos;
    }
    if(nbIsl(b) && p.o===0){ B.splice(p.k, 1); if(!B.length) B.push({ t:'p', runs:[] }); return nbClampPos(B, { k:p.k, o:0 }); }
    if(!nbIsl(b) && p.o < nbRunsLen(b.runs)) return false;
    const nx = B[p.k+1];
    if(!nx) return false;
    if(nbIsl(nx)){ B.splice(p.k+1, 1); return p; }
    if(nbIsl(b)) return { k:p.k+1, o:0 };
    b.runs = nbConcat(b.runs, nx.runs);
    B.splice(p.k+1, 1);
    return p;
  }
  function nbToggleBlock(B, s, e, T){
    const ks = [];
    for(let k=s.k; k<=e.k; k++) if(B[k] && !nbIsl(B[k])) ks.push(k);
    if(!ks.length) return;
    const all = ks.every(k=> B[k].t===T);
    ks.forEach(k=> nbSetT(B[k], all ? 'p' : T));
  }
  // Text style: Heading lv (1-4) on the lines of the selection, or (all of them that heading
  // already) back to normal text, as the one heading button toggled; lv 0, normal text:
  // headings become paragraphs (lists stay lists).
  function nbSetHeads(B, s, e, lv){
    const ks = [];
    for(let k=s.k; k<=e.k; k++) if(B[k] && !nbIsl(B[k])) ks.push(k);
    if(!ks.length) return;
    const all = lv > 0 && ks.every(k=> nbLv(B[k])===lv);
    ks.forEach(k=>{ if(lv && !all) nbSetT(B[k], 'h', lv); else if(B[k].t==='h') nbSetT(B[k], 'p'); });
  }
  function nbRangeIn(B, k, s, e){ return [k===s.k ? s.o : 0, k===e.k ? e.o : nbRunsLen(B[k].runs)]; }
  function nbAllMarked(B, s, e, mk){
    let any = false;
    for(let k=s.k; k<=e.k; k++){
      if(!B[k] || nbIsl(B[k])) continue;
      const [a, z] = nbRangeIn(B, k, s, e);
      for(const r of nbSlice(B[k].runs, a, z)){ any = true; if(!r[mk]) return false; }
    }
    return any;
  }
  // The selection's one text color: a letter, null (the note's own), or undefined when it mixes them.
  function nbColorIn(B, s, e){
    let c;
    for(let k=s.k; k<=e.k; k++){
      if(!B[k] || nbIsl(B[k])) continue;
      const [a, z] = nbRangeIn(B, k, s, e);
      for(const r of nbSlice(B[k].runs, a, z)){ const x = r.c || null; if(c===undefined) c = x; else if(c!==x) return undefined; }
    }
    return c===undefined ? null : c;
  }
  function nbColorRange(B, s, e, c){
    for(let k=s.k; k<=e.k; k++){
      const b = B[k];
      if(!b || nbIsl(b)) continue;
      const [a, z] = nbRangeIn(B, k, s, e);
      if(z <= a) continue;
      const mid = nbSlice(b.runs, a, z).map(r=> nbRun(r.text, r.b, r.i, r.u, c, r.l));
      b.runs = nbConcat(nbConcat(nbSlice(b.runs, 0, a), mid), nbSlice(b.runs, z, Infinity));
    }
  }
  function nbMarkRange(B, s, e, mk, on){
    if(on==null) on = !nbAllMarked(B, s, e, mk);
    for(let k=s.k; k<=e.k; k++){
      const b = B[k];
      if(!b || nbIsl(b)) continue;
      const [a, z] = nbRangeIn(B, k, s, e);
      if(z <= a) continue;
      const mid = nbSlice(b.runs, a, z).map(r=>{ const x = nbRun(r.text, r.b, r.i, r.u, r.c, r.l); x[mk] = on; return x; });
      b.runs = nbConcat(nbConcat(nbSlice(b.runs, 0, a), mid), nbSlice(b.runs, z, Infinity));
    }
  }
  // (l, a word link, only with it on both sides: what's typed at a link's edge stays out of it)
  function nbMarksAt(B, p){
    const b = B[p.k];
    if(!b || nbIsl(b)) return { b:false, i:false, u:false, c:null, l:null };
    const r = p.o > 0 ? nbSlice(b.runs, p.o-1, p.o)[0] : nbSlice(b.runs, 0, 1)[0];
    if(!r) return { b:false, i:false, u:false, c:null, l:null };
    const nx = p.o > 0 && r.l ? nbSlice(b.runs, p.o, p.o+1)[0] : null;
    return { b:r.b, i:r.i, u:r.u, c:r.c || null, l: nx && nx.l===r.l ? r.l : null };
  }
  function nbSliceBlocks(B, s, e){
    const out = [];
    for(let k=s.k; k<=e.k; k++){
      const b = B[k];
      if(!b) continue;
      if(nbIsl(b)){ const a = k===s.k ? s.o : 0, z = k===e.k ? e.o : 1; if(z > a) out.push(nbCopyBlock(b)); continue; }
      const [a, z] = nbRangeIn(B, k, s, e);
      out.push(nbWithRuns(b, nbSlice(b.runs, a, z)));
    }
    return out;
  }
  // Units of a fragment (characters, an island 1, a line break 1) and its first n.
  function nbFragUnits(frag){ return frag.reduce((n, b)=> n + nbBlockLen(b), 0) + Math.max(0, frag.length-1); }
  function nbFragHead(frag, n){
    const out = [];
    for(const b of frag){
      if(n <= 0 && out.length) break;
      if(nbIsl(b)){ if(n >= 1) out.push(b); n -= 2; continue; }
      const L = nbRunsLen(b.runs), take = Math.max(0, Math.min(L, n));
      let runs = nbSlice(b.runs, 0, take);
      const t = nbRunsText(runs);
      if(take < L && /[\ud800-\udbff]$/.test(t)) runs = nbSlice(b.runs, 0, take-1);      // never half an emoji
      out.push(nbWithRuns(b, runs));
      n -= L + 1;
    }
    return out;
  }
  // The edit with the fragment, cut to fit the limit (null when nothing fits).
  function nbFit(B, s, e, frag){
    const tryN = (n)=>{
      const C = B.map(nbCopyBlock);
      const p0 = nbDelete(C, s, e);
      const pos = nbInsert(C, p0, n==null ? frag : nbFragHead(frag, n));
      return { C, pos, len:nbSerialize({ blocks:C }).length };
    };
    const full = tryN(null);
    if(full.len <= NB_MAX) return full;
    let best = tryN(0);
    if(best.len > NB_MAX) return null;
    let lo = 0, hi = nbFragUnits(frag);
    while(hi - lo > 1){
      const mid = (lo + hi) >> 1, t = tryN(mid);
      if(t.len <= NB_MAX){ lo = mid; best = t; } else hi = mid;
    }
    best.trimmed = true;
    return best;
  }

  // ---- the editor ----
  function nbEdOf(el){ return (el && el._nb) || null; }
  function nbSelIn(ed){
    const s = window.getSelection ? window.getSelection() : null;
    if(!s || !s.rangeCount || !s.anchorNode || !s.focusNode) return null;
    if(!ed.el.contains(s.anchorNode) || !ed.el.contains(s.focusNode)) return null;
    return s;
  }
  function nbRead(ed){
    const s = nbSelIn(ed);
    const r = nbFromDom(ed.el, { points: s ? [{ node:s.anchorNode, off:s.anchorOffset }, { node:s.focusNode, off:s.focusOffset }] : [] });
    return { blocks:r.blocks, a: s ? r.hit[0] : null, f: s ? r.hit[1] : null };
  }
  function nbDomPt(root, P){
    const kids = root.childNodes;
    if(!kids.length) return { node:root, off:0 };
    const k = Math.max(0, Math.min(P.k, kids.length-1)), blk = kids[k];
    if(nbIslEl(blk)) return { node:root, off: k + (P.o > 0 ? 1 : 0) };
    let acc = 0, last = null, t;
    const w = document.createTreeWalker(blk, NodeFilter.SHOW_TEXT);
    while((t = w.nextNode())){
      last = t;
      if(acc + t.length >= P.o) return { node:t, off:Math.max(0, P.o - acc) };
      acc += t.length;
    }
    return last ? { node:last, off:last.length } : { node:blk, off:0 };
  }
  function nbSetSel(ed, a, f){
    ed.lastSel = { a, f: f || a };
    if(document.activeElement!==ed.el) return;
    const s = window.getSelection ? window.getSelection() : null;
    if(!s) return;
    const A = nbDomPt(ed.el, a), F = nbDomPt(ed.el, f || a);
    try{ s.setBaseAndExtent(A.node, A.off, F.node, F.off); }catch(e){}
  }
  function nbCaretEnd(ed){
    const B = nbFromDom(ed.el).blocks;
    const e = nbEndPos(B);
    nbSetSel(ed, e, e);
  }
  function nbFocus(ed){
    if(!ed) return;
    if(document.activeElement!==ed.el){
      try{ ed.el.focus({ preventScroll:true }); }catch(e){ ed.el.focus(); }
      if(ed.lastSel) nbSetSel(ed, ed.lastSel.a, ed.lastSel.f); else nbCaretEnd(ed);
    }
  }
  function nbRenderCount(ed){
    const c = ed.count;
    if(!c) return;
    const left = NB_MAX - ed.len;
    const t = ed.msg || (left < 500 ? (left <= 0 ? NB_LIMIT_MSG : left.toLocaleString()+' character'+(left===1 ? '' : 's')+' left') : '');
    if(c.textContent!==t) c.textContent = t;
    c.hidden = !t;
  }
  function nbSay(ed, msg){
    ed.msg = msg;
    nbRenderCount(ed);
    clearTimeout(ed.msgT);
    ed.msgT = setTimeout(()=>{ ed.msg = ''; nbRenderCount(ed); }, 4000);
  }
  function nbAfter(ed, text, fire){
    if(nbWl && nbWl.ed===ed) nbWlClose(false);       // the note changed under the words it was to link
    ed.len = text.length;
    const f0 = ed.el.firstElementChild, b0 = f0 ? f0.getAttribute('data-b') || 'p' : 'p';
    ed.el.classList.toggle('nb-empty', text==='' && ed.el.childNodes.length<=1 && (b0==='p' || b0==='h'));
    nbRenderCount(ed);
    nbBarState(ed);
    if(fire){
      ed.firing = true;
      try{ ed.el.dispatchEvent(new Event('input', { bubbles:true })); }finally{ ed.firing = false; }
    }
  }
  function nbLoad(ed, v){
    if(nbMenu && nbMenu.ed===ed) nbMenuClose(false);
    nbRenderBlocks(ed.el, nbParse(v).blocks, ed.ctx);
    ed.pending = null;
    ed.lastSel = null;
    ed.msg = '';
    const t = ed.el.value;
    clearTimeout(ed.undo.t);
    ed.undo = { stack:[{ text:t, sel:null }], i:0, t:0 };
    ed.good = { text:t, sel:null };
    if(document.activeElement===ed.el) nbCaretEnd(ed);
    nbAfter(ed, t, false);
  }
  // ---- undo: our own stack of {text, sel} ----
  function nbSnap(ed){
    const U = ed.undo;
    clearTimeout(U.t); U.t = 0;
    const r = nbRead(ed);
    const s = { text:nbSerialize({ blocks:r.blocks }), sel: r.a ? { a:r.a, f:r.f } : ed.lastSel };
    const top = U.stack[U.i];
    if(top && top.text===s.text){ top.sel = s.sel; return; }
    U.stack = U.stack.slice(0, U.i+1);
    U.stack.push(s);
    if(U.stack.length > 100) U.stack.shift();
    U.i = U.stack.length-1;
  }
  function nbSnapSoon(ed){ const U = ed.undo; clearTimeout(U.t); U.t = setTimeout(()=> nbSnap(ed), 400); }
  function nbRestore(ed, s){
    const B = nbParse(s.text).blocks;
    nbRenderBlocks(ed.el, B, ed.ctx);
    const BB = B.length ? B : [{ t:'p', runs:[] }];
    if(s.sel) nbSetSel(ed, nbClampPos(BB, s.sel.a), nbClampPos(BB, s.sel.f)); else nbCaretEnd(ed);
    ed.pending = null;
    ed.good = { text:s.text, sel:s.sel };
    nbAfter(ed, s.text, true);
  }
  function nbUndo(ed){ nbSnap(ed); const U = ed.undo; if(U.i > 0){ U.i--; nbRestore(ed, U.stack[U.i]); } }
  function nbRedo(ed){ nbSnap(ed); const U = ed.undo; if(U.i < U.stack.length-1){ U.i++; nbRestore(ed, U.stack[U.i]); } }
  // One model edit: read the DOM and the selection (or the remembered one),
  // fn(B, s, e) edits B and returns the caret ({k,o}, or {s,e} to keep a
  // range, false for nothing), then redraw, save (an input event) and
  // record it for undo.
  function nbApply(ed, fn, o){
    o = o || {};
    const r = nbRead(ed);
    const B = r.blocks.length ? r.blocks : [{ t:'p', runs:[] }];
    let a = r.a, f = r.f;
    if(o.sel){ a = o.sel.a; f = o.sel.f; }
    else if(!a){ if(ed.lastSel){ a = ed.lastSel.a; f = ed.lastSel.f; } else a = f = nbEndPos(B); }
    a = nbClampPos(B, a); f = nbClampPos(B, f);
    const fwd = nbCmp(a, f) <= 0, s = fwd ? a : f, e = fwd ? f : a;
    if(!o.join) nbSnap(ed);        // o.join, o.soon: typing that goes on (nbTypeText in a link): one undo step, as the browser's own typing
    const pos = fn(B, s, e);
    if(pos===false) return false;
    const text = nbSerialize({ blocks:B });
    if(text.length > NB_MAX){ nbSay(ed, NB_LIMIT_MSG); return false; }
    nbRenderBlocks(ed.el, B, ed.ctx);
    const BB = B.length ? B : [{ t:'p', runs:[] }];
    if(pos && pos.s) nbSetSel(ed, nbClampPos(BB, fwd ? pos.s : pos.e), nbClampPos(BB, fwd ? pos.e : pos.s));
    else nbSetSel(ed, nbClampPos(BB, pos), nbClampPos(BB, pos));
    ed.good = { text, sel:ed.lastSel };
    nbAfter(ed, text, true);
    if(o.soon) nbSnapSoon(ed); else nbSnap(ed);
    return true;
  }
  function nbInsertFrag(ed, frag, plainLines, o){
    let ok = true, trimmed = false;
    const done = nbApply(ed, (B, s, e)=>{
      e = nbLineEnd(B, s, e);     // a triple-click's selection: the next line stays
      const cur = B[s.k];
      if(plainLines && cur && (cur.t==='li' || cur.t==='ol')) frag.forEach(b=>{ if(b.t==='p') b.t = cur.t; });
      let have = B.filter(b=> b.t==='dg').length;
      frag = frag.filter(b=> b.t!=='dg' || have++ < NB_MAX_DG);
      if(!frag.length) return false;
      const fit = nbFit(B, s, e, frag);
      if(!fit || (fit.trimmed && o && o.whole)){ ok = false; return false; }
      trimmed = !!fit.trimmed;
      B.length = 0;
      fit.C.forEach(b=> B.push(b));
      return fit.pos;
    }, o);
    if(!ok || trimmed) nbSay(ed, NB_LIMIT_MSG);
    return done;
  }
  function nbTypeText(ed, data){
    const r = nbRead(ed);
    const p = r.a ? (nbCmp(r.a, r.f) <= 0 ? r.a : r.f) : null;
    if(ed.pending && ed.pending.tail && (!p || nbCmp(ed.pending.at, r.a) || nbCmp(r.a, r.f))) ed.pending = null;      // the caret moved this very frame
    const marks = ed.pending || (p ? nbMarksAt(r.blocks.length ? r.blocks : [{ t:'p', runs:[] }], nbClampPos(r.blocks, p)) : null);
    const inL = marks && marks.l, more = ed.pending && ed.pending.tail;
    ed.pending = null;
    const ok = nbInsertFrag(ed, nbFromPlain(data, false, marks), true, inL ? { join:!!more, soon:true } : undefined);
    if(ok && inL) nbWlTail(ed, inL);
    return ok;
  }
  // Enter; on a line of its own '---' (typed, at its end) makes a divider line and a new line under it (Cmd+Z: the text again)
  function nbEnter(ed){
    return nbApply(ed, (B, s, e)=>{
      const b = B[s.k];
      if(!nbCmp(s, e) && b && b.t==='p' && s.o===3 && nbRunsText(b.runs)==='---'){ B.splice(s.k, 1, { t:'hr' }, { t:'p', runs:[] }); return { k:s.k+1, o:0 }; }
      return nbSplit(B, nbDelete(B, s, e));
    });
  }
  // dir: -1 Backspace, 1 Delete, 0 a cut. A selection goes; one that's empty in the model (the
  // DOM's selection over an island's edge), or holds only the line break beside an island, is
  // the key alone (at the end it faces), so the key never does nothing.
  function nbDel(ed, dir){
    return nbApply(ed, (B, s, e)=>{
      if(nbCmp(s, e) < 0){
        const t0 = dir ? nbSerialize({ blocks:B }) : '', p = nbDelete(B, s, e);
        if(!dir || nbSerialize({ blocks:B })!==t0) return p;
        return nbJoin(B, dir < 0 ? e : s, dir);
      }
      return dir ? nbJoin(B, s, dir) : false;
    });
  }
  // Left or Up at the start of the note's first line of text when only diagrams or divider lines
  // are above it (Right or Down at the end of its last, only islands under it): an empty line
  // there for the caret, as the keys have no other way past an island at the note's edge (2026-11-02)
  function nbEdgeLine(ed, dir){
    const q = nbQuick(ed);
    if(!q || !q.collapsed || q.cross || !(dir < 0 ? q.atStart : q.atEnd)) return false;
    const r = nbRead(ed);
    if(!r.a) return false;
    const k = r.a.k, out = dir < 0 ? r.blocks.slice(0, k) : r.blocks.slice(k+1);
    if(!out.length || !out.every(nbIsl)) return false;
    return nbApply(ed, (B)=>{
      const at = dir < 0 ? 0 : B.length;
      B.splice(at, 0, { t:'p', runs:[] });
      return { k:at, o:0 };
    });
  }
  function nbMark(ed, mk){
    nbFocus(ed);
    const r = nbRead(ed);
    const B = r.blocks.length ? r.blocks : [{ t:'p', runs:[] }];
    const a = r.a ? nbClampPos(B, r.a) : null, f = r.f ? nbClampPos(B, r.f) : null;
    if(!a || nbCmp(a, f)===0){
      // no selection: the next characters typed get the mark
      const cur = ed.pending || nbMarksAt(B, a || nbEndPos(B));
      ed.pending = { b:cur.b, i:cur.i, u:cur.u, c:cur.c || null, l:cur.l || null, at:a || nbEndPos(B) };
      ed.pending[mk] = !cur[mk];
      nbBarState(ed);
      return true;
    }
    return nbApply(ed, (B2, s, e)=>{ nbMarkRange(B2, s, e, mk, null); return { s, e }; });
  }
  // A selection that ends at the start of the next line (a triple-click's: 'line\n') ends with its
  // own line for the line commands: the next line isn't in it.
  function nbLineEnd(B, s, e){ return e.k > s.k && e.o===0 && !nbIsl(B[e.k-1]) ? { k:e.k-1, o:nbBlockLen(B[e.k-1]) } : e; }
  function nbBlockCmd(ed, T){ nbFocus(ed); return nbApply(ed, (B, s, e)=>{ nbToggleBlock(B, s, nbLineEnd(B, s, e), T); return { s, e }; }); }
  // sel: the selection when a menu opened (the menu had the focus since), else the note's own
  function nbHeadCmd(ed, lv, sel){ nbFocus(ed); return nbApply(ed, (B, s, e)=>{ nbSetHeads(B, s, nbLineEnd(B, s, e), lv); return { s, e }; }, sel ? { sel } : undefined); }
  // A text color (c: a letter, or null for the note's own) on the selection, or at a caret
  // for what's typed next (as Cmd+B there).
  function nbColorCmd(ed, c, sel){
    nbFocus(ed);
    const r = nbRead(ed);
    const B = r.blocks.length ? r.blocks : [{ t:'p', runs:[] }];
    const L = sel || (r.a ? { a:r.a, f:r.f } : ed.lastSel);
    const a = L ? nbClampPos(B, L.a) : nbEndPos(B), f = L ? nbClampPos(B, L.f) : a;
    if(!nbCmp(a, f)){
      if(sel) nbSetSel(ed, a, a);
      const cur = ed.pending || nbMarksAt(B, a);
      ed.pending = { b:cur.b, i:cur.i, u:cur.u, c:c || null, l:cur.l || null, at:a };
      nbBarState(ed);
      return true;
    }
    return nbApply(ed, (B2, s, e)=>{ nbColorRange(B2, s, e, c || null); return { s, e }; }, { sel:{ a, f } });
  }
  // The Divider line button: a divider after the caret's line (in place of an empty line),
  // with a line after it for the caret when it ends the note; the caret goes under it.
  function nbHrCmd(ed){
    nbFocus(ed);
    return nbApply(ed, (B, s, e)=>{
      let k = nbLineEnd(B, s, e).k;
      const b = B[k];
      if(b && b.t==='p' && !b.runs.length) B.splice(k, 1, { t:'hr' });
      else B.splice(++k, 0, { t:'hr' });
      if(k===B.length-1) B.push({ t:'p', runs:[] });
      return { k:k+1, o:0 };
    });
  }
  function nbClearFmt(ed){
    nbFocus(ed);
    ed.pending = null;
    return nbApply(ed, (B, s, e)=>{
      let S = s, E = e;
      if(nbCmp(s, e)===0 && B[s.k] && !nbIsl(B[s.k])){ S = { k:s.k, o:0 }; E = { k:s.k, o:nbRunsLen(B[s.k].runs) }; }
      ['b', 'i', 'u'].forEach(m=> nbMarkRange(B, S, E, m, false));
      nbColorRange(B, S, E, null);
      for(let k=s.k, z=nbLineEnd(B, s, e).k; k<=z; k++) if(B[k] && !nbIsl(B[k])) nbSetT(B[k], 'p');
      return { s, e };
    });
  }
  function nbNormalize(ed){
    if(nbCanonical(ed.el)) return false;
    const r = nbRead(ed);
    const B = r.blocks.length ? r.blocks : [{ t:'p', runs:[] }];
    nbRenderBlocks(ed.el, B, ed.ctx);
    if(r.a) nbSetSel(ed, nbClampPos(B, r.a), nbClampPos(B, r.f));
    return true;
  }
  // A quick look at the selection: does it leave its block (or sit on an
  // island), and is a collapsed caret at its block's start or end?
  function nbQuick(ed){
    const s = nbSelIn(ed);
    if(!s) return null;
    const blk = (n)=>{ while(n && n.parentNode!==ed.el) n = n.parentNode; return n; };
    const A = s.anchorNode===ed.el ? null : blk(s.anchorNode), F = s.focusNode===ed.el ? null : blk(s.focusNode);
    const out = { collapsed:s.isCollapsed, cross: !A || !F || A!==F || nbIslEl(A) || !nbCanonical(ed.el), atStart:false, atEnd:false };
    if(out.collapsed && !out.cross){
      try{
        const rg = document.createRange();
        rg.setStart(A, 0); rg.setEnd(s.anchorNode, s.anchorOffset);
        const o = rg.toString().length;
        out.atStart = o===0;
        out.atEnd = o >= A.textContent.length;
      }catch(e){ out.cross = true; }
    }
    return out;
  }
  // Markdown at the start of a paragraph: '# ' to '#### ' (a space typed after one to four #)
  // makes it Heading 1 to 4. The space goes in first, so Cmd+Z gives the typed '## ' back.
  function nbQuickHead(ed){
    const q = nbQuick(ed);
    if(!q || !q.collapsed || q.cross || ed.pending) return false;
    const r = nbRead(ed);
    const b = r.a ? r.blocks[r.a.k] : null;
    if(!b || b.t!=='p') return false;
    const hs = nbRunsText(nbSlice(b.runs, 0, r.a.o));
    if(!/^#{1,4}$/.test(hs)) return false;
    nbTypeText(ed, ' ');
    return nbApply(ed, (B, s)=>{
      const x = B[s.k];
      if(!x || x.t!=='p' || nbRunsText(nbSlice(x.runs, 0, hs.length+1))!==hs+' ') return false;
      x.runs = nbSlice(x.runs, hs.length+1, Infinity);
      nbSetT(x, 'h', hs.length);
      return { k:s.k, o:Math.max(0, s.o - hs.length - 1) };
    });
  }
  function nbIslandIndex(ed, isl){ return Array.prototype.indexOf.call(ed.el.childNodes, isl); }
  function nbRemoveIsland(ed, isl){
    nbNormalize(ed);
    const k = nbIslandIndex(ed, isl);
    if(k < 0) return false;
    return nbApply(ed, (B)=>{ if(!nbIsl(B[k])) return false; B.splice(k, 1); if(!B.length) B.push({ t:'p', runs:[] }); return nbClampPos(B, { k, o:0 }); }, { sel:{ a:{ k, o:0 }, f:{ k, o:0 } } });
  }
  // What the toolbar shows for a selection (r: nbRead, else read now; sel, a remembered one,
  // in place of r's): its marks (m), its color (c: a letter, null for the note's own,
  // undefined for a mix), its first line's type (bt) and heading level (lv, 0 for none).
  function nbSelState(ed, r, sel){
    r = r || nbRead(ed);
    const B = r.blocks.length ? r.blocks : [{ t:'p', runs:[] }];
    const L = sel || (r.a ? { a:r.a, f:r.f } : null);
    const out = { m:{ b:false, i:false, u:false }, c:null, bt:null, lv:0 };
    if(!L) return out;
    const a = nbClampPos(B, L.a), f = nbClampPos(B, L.f), fwd = nbCmp(a, f) <= 0, s = fwd ? a : f, e = fwd ? f : a;
    if(nbCmp(s, e)===0){ const x = ed.pending || nbMarksAt(B, s); out.m = x; out.c = x.c || null; }
    else { out.m = { b:nbAllMarked(B, s, e, 'b'), i:nbAllMarked(B, s, e, 'i'), u:nbAllMarked(B, s, e, 'u') }; out.c = nbColorIn(B, s, e); }
    out.bt = B[s.k] ? B[s.k].t : null;
    out.lv = nbLv(B[s.k]);
    return out;
  }
  function nbBarState(ed, r){
    if(!ed.bar) return;
    r = r || nbRead(ed);
    const st = nbSelState(ed, r);
    ed.bar.querySelectorAll('.nb-btn[aria-pressed]').forEach(btn=>{
      const c = btn.dataset.cmd;
      const on = c==='b' || c==='i' || c==='u' ? !!st.m[c] : st.bt===c;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    // Text style: the level's number beside its H (and inverted, as the old Heading button was); Text color: the bar under its A.
    // Their names say the current value too (a screen reader hears "Text style: Heading 2").
    const hs = ed.bar.querySelector('.nb-btn-hs'), tc = ed.bar.querySelector('.nb-btn-tc');
    const name = (b, v)=>{ if(b.getAttribute('aria-label')!==v) b.setAttribute('aria-label', v); };
    if(hs){ hs.setAttribute('data-lv', String(st.lv)); hs.classList.toggle('is-on', st.lv > 0); name(hs, 'Text style: '+(st.lv ? 'Heading '+st.lv : 'Normal text')); }
    if(tc){ tc.setAttribute('data-c', st.c || ''); name(tc, 'Text color: '+(st.c===undefined ? 'Mixed' : (st.c ? NB_TNAMES[st.c] : 'Default'))); }
    // Link to a move: words selected, or in a link (inverted, as a heading is); else it says what it needs
    const wl = ed.bar.querySelector('.nb-btn-wl');
    if(wl){
      const w = nbWlState(ed, r), t = w ? 'Link to a move ('+(NB_MAC ? 'Cmd' : 'Ctrl')+'+K)' : NB_WL_HINT;
      wl.setAttribute('aria-disabled', w ? 'false' : 'true');
      wl.classList.toggle('is-on', !!(w && w.l && r.a));
      if(wl.title!==t) wl.title = t;
    }
  }
  var NB_ICONS = {
    b:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5h5.6a3.7 3.7 0 0 1 0 7.4H7zM7 11.9h6.6a3.8 3.8 0 0 1 0 7.6H7z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/></svg>',
    i:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4.5h7M6.5 19.5h7M14.5 4.5l-5 15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    u:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v7a5 5 0 0 0 10 0V4M5 20.5h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    hs:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 5v14M14.5 5v14M4.5 12h10" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path class="nb-hd nb-hd-1" d="M18.4 12.6l2-1.2V19"/><path class="nb-hd nb-hd-2" d="M17.6 12.9a1.9 1.9 0 0 1 3.7.5c0 1.6-3.7 3.3-3.7 5.6h3.9"/><path class="nb-hd nb-hd-3" d="M17.7 11.4h3.5l-2 2.6a2.3 2.3 0 1 1-1.6 4.3"/><path class="nb-hd nb-hd-4" d="M20.4 19v-7.6l-3.1 5.1h4.4"/></g></svg>',
    li:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="7" r="1.7" fill="currentColor"/><circle cx="5" cy="12" r="1.7" fill="currentColor"/><circle cx="5" cy="17" r="1.7" fill="currentColor"/><path d="M9.5 7H20M9.5 12H20M9.5 17H20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    ol:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.6l1.6-1.1v4.8M3.6 12.2a1.5 1.5 0 1 1 2.5 1.2L3.6 16h3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 18.7h1.8a1 1 0 0 1 0 2H4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M10 7H20M10 12H20M10 18H20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    tc:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 16L12 4l5.5 12M8.5 11.7h7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><rect class="nb-tc-bar" x="4" y="18.3" width="16" height="3.6" rx="1"/></svg>',
    hr:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5h14M5 18.5h14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity=".45"/><path d="M3 12h18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    dg:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 3.5h4.25v4.25H3.5zM12 3.5h4.25v4.25H12zM7.75 7.75H12V12H7.75zM16.25 7.75h4.25V12h-4.25zM3.5 12h4.25v4.25H3.5zM12 12h4.25v4.25H12zM7.75 16.25H12v4.25H7.75zM16.25 16.25h4.25v4.25h-4.25z" fill="currentColor"/></svg>',
    wl:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4.4 4.4 0 0 0 6.3 0l3-3A4.4 4.4 0 0 0 13 4.7l-1.2 1.2M14 10a4.4 4.4 0 0 0-6.3 0l-3 3a4.4 4.4 0 0 0 6.3 6.3l1.2-1.2" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    x:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 5.5h11M10 5.5v13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M15 14.5l5 5M20 14.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    caret:'<svg class="nb-caret" viewBox="0 0 8 24" aria-hidden="true"><path d="M1.2 10.6l2.8 2.8 2.8-2.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  function nbBuildBar(ed, review){
    const mod = NB_MAC ? 'Cmd' : 'Ctrl', alt = NB_MAC ? 'Option' : 'Alt';
    const bar = nbEl('div', 'nb-bar');
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Formatting');
    if(ed.el.id) bar.setAttribute('aria-controls', ed.el.id);
    const tools = [['b', 'Bold', mod+'+B', 1], ['i', 'Italic', mod+'+I', 1], ['u', 'Underline', mod+'+U', 1], '|',
      ['hs', 'Text style', mod+'+'+alt+'+1 to 4, normal text '+mod+'+'+alt+'+0', 'menu'], ['li', 'Bulleted list', mod+'+Shift+8', 1], ['ol', 'Numbered list', mod+'+Shift+7', 1], '|',
      ['tc', 'Text color', '', 'menu'], ['hr', 'Divider line', '', 0], '|'];
    if(review) tools.push(['wl', 'Link to a move', mod+'+K', 0], ['dg', 'Add this position as a diagram', '', 0], '|');
    tools.push(['x', 'Clear formatting', '', 0]);
    tools.forEach(t=>{
      if(t==='|'){ const s = nbEl('span', 'nb-sep'); s.setAttribute('aria-hidden', 'true'); bar.appendChild(s); return; }
      const b = nbEl('button', 'nb-btn nb-btn-'+t[0]);
      b.type = 'button';
      b.dataset.cmd = t[0];
      b.setAttribute('aria-label', t[1]);
      b.title = t[1] + (t[2] ? ' ('+t[2]+')' : '');
      if(t[3]==='menu'){ b.classList.add('nb-btn-menu'); b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); }
      else if(t[3]) b.setAttribute('aria-pressed', 'false');
      b.tabIndex = bar.querySelector('.nb-btn') ? -1 : 0;
      b.innerHTML = NB_ICONS[t[0]] + (t[3]==='menu' ? NB_ICONS.caret : '');         // app constants
      bar.appendChild(b);
    });
    const keep = (e)=>{ if(e.target.closest && e.target.closest('.nb-btn')) e.preventDefault(); };   // the caret stays in the note
    bar.addEventListener('pointerdown', keep);
    bar.addEventListener('mousedown', keep);
    bar.addEventListener('click', (e)=>{
      const b = e.target.closest && e.target.closest('.nb-btn');
      if(!b) return;
      const c = b.dataset.cmd;
      if(c==='b' || c==='i' || c==='u') nbMark(ed, c);
      else if(c==='li' || c==='ol') nbBlockCmd(ed, c);
      else if(c==='hs' || c==='tc') nbMenuToggle(ed, b, c, e.detail===0 ? 'checked' : null);      // detail 0: Enter or Space on it
      else if(c==='hr') nbHrCmd(ed);
      else if(c==='wl') nbWlToggle(ed);
      else if(c==='x') nbClearFmt(ed);
      else if(c==='dg') nbInsertDiagram(typeof hvNode==='function' ? hvNode() : null);
    });
    bar.addEventListener('keydown', (e)=>{
      const a = document.activeElement;
      if((e.key==='ArrowDown' || e.key==='ArrowUp') && a && bar.contains(a) && a.classList.contains('nb-btn-menu')){
        e.preventDefault(); e.stopPropagation();
        nbMenuOpen(ed, a, a.dataset.cmd, e.key==='ArrowUp' ? 'last' : 'checked');
        return;
      }
      if(e.key!=='ArrowLeft' && e.key!=='ArrowRight' && e.key!=='Home' && e.key!=='End') return;
      const items = [...bar.querySelectorAll('.nb-btn')];
      let i = items.indexOf(document.activeElement);
      if(i < 0) return;
      e.preventDefault(); e.stopPropagation();
      i = e.key==='Home' ? 0 : e.key==='End' ? items.length-1 : (i + (e.key==='ArrowRight' ? 1 : -1) + items.length) % items.length;
      items.forEach((x, j)=>{ x.tabIndex = j===i ? 0 : -1; });
      items[i].focus();
    });
    if(typeof ResizeObserver==='function') new ResizeObserver(()=> nbSepTidy(bar)).observe(bar);
    return bar;
  }
  // A wrapped bar: a separator that starts or ends a row is hidden (its room kept, so the rows stay as they are).
  function nbSepTidy(bar){
    const kids = [...bar.children], mid = (r)=> r.top + r.height/2;
    kids.forEach((s, i)=>{
      if(!s.classList.contains('nb-sep')) return;
      const r = s.getBoundingClientRect();
      if(!r.height) return;
      const row = (x)=>{ if(!x) return false; const q = x.getBoundingClientRect(); return q.height > 0 && Math.abs(mid(q) - mid(r)) < q.height/2; };
      const edge = !row(kids[i-1]) || !row(kids[i+1]);
      s.style.visibility = edge ? 'hidden' : '';
    });
  }

  // ---- the toolbar's two menus: Text style (normal text, Heading 1-4) and Text color ----
  // One open at a time (nbMenu). It floats over the page (fixed; in the pop-up inside its
  // overlay, which keeps the keys to itself), under its button or above it when there's no
  // room, and applies to the selection the note had when it opened. Opened with the mouse or a
  // tap, the caret stays in the note (a tablet's keyboard stays up): the arrows then go into the
  // menu, any other key closes it and does what it does. From the keyboard (Enter, Space or
  // Arrow Down on its button) the focus goes into it. Escape closes it and gives the focus back,
  // Tab or a click elsewhere closes it.
  var nbMenu = null;     // { ed, btn, el, kind:'hs'|'tc', sel, byKey }
  function nbMenuItems(m){ return [...m.el.querySelectorAll('.nb-mi')]; }
  function nbMenuFocus(m, i){
    const it = nbMenuItems(m);
    if(!it.length) return;
    try{ it[(i + it.length) % it.length].focus({ preventScroll:true }); }catch(e){}
  }
  function nbMenuClose(refocus){
    const m = nbMenu;
    if(!m) return;
    nbMenu = null;
    m.el.remove();
    m.btn.setAttribute('aria-expanded', 'false');
    m.btn.removeAttribute('aria-controls');
    if(!refocus) return;
    if(m.byKey && m.btn.isConnected){ try{ m.btn.focus({ preventScroll:true }); }catch(e){} }
    else if(m.ed.el.isConnected && document.activeElement!==m.ed.el){ nbFocus(m.ed); if(m.sel) nbSetSel(m.ed, m.sel.a, m.sel.f); }
  }
  function nbMenuPlace(m){
    const el = m.el, r = m.btn.getBoundingClientRect();
    if(!r.width || r.bottom < 0 || r.top > innerHeight){ nbMenuClose(false); return; }      // its button went out of sight
    const w = el.offsetWidth, h = el.offsetHeight;
    const below = innerHeight - 8 - (r.bottom + 4), above = r.top - 4 - 8;
    const up = h > below && above > below;
    const left = Math.max(8, Math.min(r.left, innerWidth - w - 8));
    const top = up ? Math.max(8, r.top - 4 - h) : Math.max(8, Math.min(r.bottom + 4, innerHeight - 8 - h));
    el.style.left = left+'px';
    el.style.top = top+'px';
    el.classList.toggle('nb-menu-up', up);
    // an ancestor with a transform would carry a fixed box along: measured, and put back
    const g = el.getBoundingClientRect();
    if(Math.abs(g.left - left) > 0.5 || Math.abs(g.top - top) > 0.5){ el.style.left = (2*left - g.left)+'px'; el.style.top = (2*top - g.top)+'px'; }
  }
  // focus: null (the mouse or a tap), 'checked' (the current item) or 'last'
  function nbMenuOpen(ed, btn, kind, focus){
    nbMenuClose(false);
    const r = nbRead(ed);
    const sel = r.a ? { a:r.a, f:r.f } : ed.lastSel;
    const st = nbSelState(ed, r, sel);
    const mod = NB_MAC ? 'Cmd' : 'Ctrl', alt = NB_MAC ? 'Option' : 'Alt';
    const el = nbEl('div', 'nb-menu nb-menu-'+kind);
    el.id = 'nb-menu';
    el.setAttribute('role', 'menu');
    el.setAttribute('aria-label', kind==='hs' ? 'Text style' : 'Text color');
    const item = (host, cls, text, v, on)=>{
      const b = nbEl('button', 'nb-mi '+cls, text);
      b.type = 'button';
      b.tabIndex = -1;
      if(text) b.setAttribute('aria-label', text);         // its name as written (Heading 4 is shown in capitals)
      b.setAttribute('role', 'menuitemradio');
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.dataset.v = v;
      host.appendChild(b);
      return b;
    };
    if(kind==='hs'){
      item(el, 'nb-mi-h0', 'Normal text', '0', st.lv===0).title = 'Normal text ('+mod+'+'+alt+'+0)';
      for(let lv=1; lv<=4; lv++) item(el, 'nb-mi-h'+lv, 'Heading '+lv, String(lv), st.lv===lv).title = 'Heading '+lv+' ('+mod+'+'+alt+'+'+lv+')';
    } else {
      const d = item(el, 'nb-mi-c0', 'Default', '', st.c===null);
      const dot = nbEl('span', 'nb-sw-dot');
      dot.setAttribute('aria-hidden', 'true');
      d.insertBefore(dot, d.firstChild);
      const grid = nbEl('div', 'nb-sws');
      grid.setAttribute('role', 'none');
      el.appendChild(grid);
      NB_TCODES.forEach(c=>{ const b = item(grid, 'nb-sw nb-sw-'+c, null, c, st.c===c); b.setAttribute('aria-label', NB_TNAMES[c]); b.title = NB_TNAMES[c]; });
    }
    (btn.closest('.modal-overlay') || document.body).appendChild(el);
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-controls', el.id);
    const m = nbMenu = { ed, btn, el, kind, sel, byKey:!!focus };
    nbMenuPlace(m);
    const keep = (e)=> e.preventDefault();     // the caret stays in the note (a click between its items too)
    el.addEventListener('pointerdown', keep);
    el.addEventListener('mousedown', keep);
    el.addEventListener('click', (e)=>{ const it = e.target.closest && e.target.closest('.nb-mi'); if(it) nbMenuPick(it); });
    if(focus && nbMenu===m){
      const it = nbMenuItems(m);
      nbMenuFocus(m, focus==='last' ? it.length-1 : Math.max(0, it.findIndex(x=> x.getAttribute('aria-checked')==='true')));
    }
  }
  function nbMenuToggle(ed, btn, kind, focus){
    if(nbMenu && nbMenu.btn===btn){ nbMenuClose(!!focus); return; }
    nbMenuOpen(ed, btn, kind, focus);
  }
  function nbMenuPick(it){
    const m = nbMenu;
    if(!m || !m.el.contains(it)) return;
    nbMenuClose(false);
    if(!m.ed.el.isConnected) return;
    if(m.kind==='hs') nbHeadCmd(m.ed, Number(it.dataset.v), m.sel);
    else nbColorCmd(m.ed, it.dataset.v || null, m.sel);
  }
