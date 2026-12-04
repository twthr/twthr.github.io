/* ================================================================
   SATRANÇ MOTORU — 0x88, tüm kurallar, SAN, arama (negamax + AB)
   Hem ana iş parçacığında hem Worker'da çalışır.
================================================================ */
export function ChessEngine(){
'use strict';
var W=8,B=16,PAWN=1,KNIGHT=2,BISHOP=3,ROOK=4,QUEEN=5,KING=6;
var FL={NORMAL:1,CAPTURE:2,BIG:4,EP:8,PROMO:16,KC:32,QC:64};
var START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
var KN=[-33,-31,-18,-14,14,18,31,33],BI=[-17,-15,15,17],RO=[-16,-1,1,16],KI=[-17,-16,-15,-1,1,15,16,17];
var SYM={1:'p',2:'n',3:'b',4:'r',5:'q',6:'k'};
var VAL={1:100,2:320,3:330,4:500,5:900,6:0};
var RR={119:1,112:2,7:4,0:8};
var board=new Array(128).fill(0),turn=W,castling=15,ep=-1,half=0,full=1,kings={8:-1,16:-1};
var hist=[],keys=[];
function sqName(s){return 'abcdefgh'[s&15]+(8-(s>>4));}
function fromName(n){return (8-parseInt(n[1],10))*16+'abcdefgh'.indexOf(n[0]);}
function colorOf(p){return p&24;} function typeOf(p){return p&7;}
function key(){
  var e=ep;
  if(e!==-1){var dir=turn===W?16:-16,ok=false,d,s;
    for(var i=0;i<2;i++){d=dir+(i?1:-1);s=e+d;if(!(s&0x88)&&board[s]===(turn|PAWN)){ok=true;break;}}
    if(!ok)e=-1;}
  var k='';
  for(var s2=0;s2<128;s2++){if(s2&0x88){s2+=7;continue;}k+=board[s2]?String.fromCharCode(48+board[s2]):'.';}
  return k+'|'+turn+'|'+castling+'|'+e;
}
function attacked(by,sq){
  var pd=by===W?16:-16,i,s,p,d;
  for(i=0;i<2;i++){s=sq+pd+(i?1:-1);if(!(s&0x88)&&board[s]===(by|PAWN))return true;}
  for(i=0;i<8;i++){s=sq+KN[i];if(!(s&0x88)&&board[s]===(by|KNIGHT))return true;}
  for(i=0;i<8;i++){s=sq+KI[i];if(!(s&0x88)&&board[s]===(by|KING))return true;}
  for(i=0;i<4;i++){d=BI[i];s=sq+d;while(!(s&0x88)){p=board[s];if(p){if(colorOf(p)===by&&(typeOf(p)===BISHOP||typeOf(p)===QUEEN))return true;break;}s+=d;}}
  for(i=0;i<4;i++){d=RO[i];s=sq+d;while(!(s&0x88)){p=board[s];if(p){if(colorOf(p)===by&&(typeOf(p)===ROOK||typeOf(p)===QUEEN))return true;break;}s+=d;}}
  return false;
}
function inCheck(c){return attacked(c===W?B:W,kings[c]);}
function load(fen){
  var parts=String(fen).trim().split(/\s+/);
  if(parts.length<4)throw new Error('Eksik FEN alanları (en az 4 alan gerekli).');
  var ranks=parts[0].split('/');
  if(ranks.length!==8)throw new Error('FEN: 8 sıra gerekli.');
  var nb=new Array(128).fill(0),ks={8:-1,16:-1},r,f,ch,lower,ti,col,p,s;
  for(r=0;r<8;r++){f=0;
    for(var j=0;j<ranks[r].length;j++){ch=ranks[r][j];
      if(ch>='1'&&ch<='8'){f+=+ch;}
      else{lower=ch.toLowerCase();ti='pnbrqk'.indexOf(lower);
        if(ti<0||f>7)throw new Error('FEN: geçersiz taş ya da taşan sıra.');
        col=ch===lower?B:W;p=col|(ti+1);s=r*16+f;nb[s]=p;
        if(ti+1===KING){if(ks[col]!==-1)throw new Error('FEN: bir tarafta birden fazla şah.');ks[col]=s;}
        if(ti+1===PAWN&&(r===0||r===7))throw new Error('FEN: 1./8. sırada piyon olamaz.');
        f++;}}
    if(f!==8)throw new Error('FEN: her sıra tam 8 kare olmalı.');}
  if(ks[8]===-1||ks[16]===-1)throw new Error('FEN: iki şah da bulunmalı.');
  if(parts[1]!=='w'&&parts[1]!=='b')throw new Error('FEN: sıra alanı w/b olmalı.');
  var tn=parts[1]==='w'?W:B,c=0;
  if(parts[2]!=='-'){if(!/^[KQkq]+$/.test(parts[2]))throw new Error('FEN: rok alanı KQkq olmalı.');
    for(var k2=0;k2<parts[2].length;k2++)c|={K:1,Q:2,k:4,q:8}[parts[2][k2]];}
  var e2=-1;
  if(parts[3]!=='-'){if(!/^[a-h][36]$/.test(parts[3]))throw new Error('FEN: geçerken karesi a3–h6 arasında olmalı.');e2=fromName(parts[3]);}
  var h=parts[4]!==undefined?parseInt(parts[4],10):0,fu=parts[5]!==undefined?parseInt(parts[5],10):1;
  if(isNaN(h)||isNaN(fu)||h<0||fu<1)throw new Error('FEN: sayaç alanları geçersiz.');
  board=nb;turn=tn;castling=c;ep=e2;half=h;full=fu;kings=ks;hist=[];keys=[];
  if(inCheck(tn===W?B:W)){load(START);throw new Error('FEN: hamle sırası olmayan taraf şah altında olamaz.');}
  keys.push(key());return true;
}
function reset(){load(START);}
function fen(){
  var rows=[],r,f,row,empty,p,ch;
  for(r=0;r<8;r++){row='';empty=0;
    for(f=0;f<8;f++){p=board[r*16+f];
      if(!p)empty++;
      else{if(empty){row+=empty;empty=0;}ch=SYM[typeOf(p)];row+=colorOf(p)===W?ch.toUpperCase():ch;}}
    if(empty)row+=empty;rows.push(row);}
  var c='';if(castling&1)c+='K';if(castling&2)c+='Q';if(castling&4)c+='k';if(castling&8)c+='q';
  return rows.join('/')+' '+(turn===W?'w':'b')+' '+(c||'-')+' '+(ep===-1?'-':sqName(ep))+' '+half+' '+full;
}
function fenToGrid(f){
  var g=new Array(128).fill(0),ranks=f.trim().split(/\s+/)[0].split('/'),r,fi,ch,ti;
  for(r=0;r<8;r++){fi=0;
    for(var j=0;j<ranks[r].length;j++){ch=ranks[r][j];
      if(ch>='1'&&ch<='8')fi+=+ch;
      else{ti='pnbrqk'.indexOf(ch.toLowerCase());g[r*16+fi]=(ch===ch.toLowerCase()?B:W)|(ti+1);fi++;}}}
  return g;
}
function genPseudo(opts){
  var us=turn,them=us===W?B:W,moves=[],capsOnly=opts&&opts.captures,onlySq=opts&&opts.square!==undefined?opts.square:-1;
  function add(from,to,flags,promo){
    moves.push({from:from,to:to,piece:board[from],captured:(flags&FL.EP)?(them|PAWN):board[to],
      flags:flags|(board[to]?FL.CAPTURE:0),promo:promo||0});}
  function pushPawn(from,to,flags){
    var rank=to>>4;
    if((us===W&&rank===0)||(us===B&&rank===7)){
      var prs=[QUEEN,ROOK,BISHOP,KNIGHT];
      for(var i=0;i<4;i++)moves.push({from:from,to:to,piece:board[from],captured:board[to],flags:flags|FL.PROMO|(board[to]?FL.CAPTURE:0),promo:prs[i]});}
    else add(from,to,flags);}
  for(var s=0;s<128;s++){
    if(s&0x88){s+=7;continue;}
    var p=board[s];if(!p||colorOf(p)!==us)continue;
    if(onlySq!==-1&&s!==onlySq)continue;
    var t=typeOf(p),i,to,q,d;
    if(t===PAWN){
      var dir=us===W?-16:16,startRank=us===W?6:1,one=s+dir;
      if(!(one&0x88)&&!board[one]){
        if(!capsOnly||((us===W?(one>>4)===0:(one>>4)===7)))pushPawn(s,one,FL.NORMAL);
        var two=s+2*dir;
        if((s>>4)===startRank&&!board[two]&&!capsOnly)add(s,two,FL.BIG);}
      for(i=0;i<2;i++){to=s+dir+(i?1:-1);if(to&0x88)continue;
        if(board[to]&&colorOf(board[to])===them)pushPawn(s,to,FL.NORMAL);
        else if(to===ep&&!board[to])moves.push({from:s,to:to,piece:p,captured:them|PAWN,flags:FL.EP|FL.CAPTURE,promo:0});}
    }else if(t===KNIGHT||t===KING){
      var offs=t===KNIGHT?KN:KI;
      for(i=0;i<8;i++){to=s+offs[i];if(to&0x88)continue;q=board[to];
        if(!q){if(!capsOnly)add(s,to,FL.NORMAL);}
        else if(colorOf(q)===them)add(s,to,FL.NORMAL);}
      if(t===KING){
        if(us===W&&s===116){
          if((castling&1)&&!board[117]&&!board[118]&&board[119]===(W|ROOK)&&!attacked(them,116)&&!attacked(them,117)&&!attacked(them,118))add(116,118,FL.KC);
          if((castling&2)&&!board[115]&&!board[114]&&!board[113]&&board[112]===(W|ROOK)&&!attacked(them,116)&&!attacked(them,115)&&!attacked(them,114))add(116,114,FL.QC);}
        if(us===B&&s===4){
          if((castling&4)&&!board[5]&&!board[6]&&board[7]===(B|ROOK)&&!attacked(them,4)&&!attacked(them,5)&&!attacked(them,6))add(4,6,FL.KC);
          if((castling&8)&&!board[3]&&!board[2]&&!board[1]&&board[0]===(B|ROOK)&&!attacked(them,4)&&!attacked(them,3)&&!attacked(them,2))add(4,2,FL.QC);}}
    }else{
      var so=t===BISHOP?BI:t===ROOK?RO:KI;
      for(i=0;i<so.length;i++){d=so[i];to=s+d;
        while(!(to&0x88)){q=board[to];
          if(!q){if(!capsOnly)add(s,to,FL.NORMAL);}
          else{if(colorOf(q)===them)add(s,to,FL.NORMAL);break;}
          to+=d;}}}
  }
  return moves;
}
function make(m){
  var us=turn;
  hist.push({m:m,cap:m.captured,castling:castling,ep:ep,half:half,full:full,kw:kings[W],kb:kings[B]});
  board[m.to]=m.promo?(us|m.promo):board[m.from];
  board[m.from]=0;
  if(m.flags&FL.EP)board[m.to+(us===W?16:-16)]=0;
  if(m.flags&FL.KC){if(us===W){board[117]=board[119];board[119]=0;}else{board[5]=board[7];board[7]=0;}}
  if(m.flags&FL.QC){if(us===W){board[115]=board[112];board[112]=0;}else{board[3]=board[0];board[0]=0;}}
  if(typeOf(m.piece)===KING){kings[us]=m.to;castling&=us===W?~3:~12;}
  castling&=~(RR[m.from]||0)&~(RR[m.to]||0);
  ep=(m.flags&FL.BIG)?(m.from+(us===W?-16:16)):-1;
  if(typeOf(m.piece)===PAWN||m.captured)half=0;else half++;
  if(us===B)full++;
  turn=us===W?B:W;
  keys.push(key());
}
function undo(){
  var h=hist.pop();if(!h)return null;keys.pop();
  var us=turn===W?B:W;
  turn=us;castling=h.castling;ep=h.ep;half=h.half;full=h.full;kings[W]=h.kw;kings[B]=h.kb;
  var m=h.m;
  board[m.from]=m.piece;board[m.to]=0;
  if(m.flags&FL.EP)board[m.to+(us===W?16:-16)]=m.cap;
  else if(m.cap)board[m.to]=m.cap;
  if(m.flags&FL.KC){if(us===W){board[119]=board[117];board[117]=0;}else{board[7]=board[5];board[5]=0;}}
  if(m.flags&FL.QC){if(us===W){board[112]=board[115];board[115]=0;}else{board[0]=board[3];board[3]=0;}}
  return m;
}
function legal(opts){
  var pseudo=genPseudo(opts),out=[],us=turn,them=us===W?B:W;
  for(var i=0;i<pseudo.length;i++){make(pseudo[i]);if(!attacked(them,kings[us]))out.push(pseudo[i]);undo();}
  return out;
}
function toSAN(m,all){
  if(m.flags&FL.KC)return 'O-O';
  if(m.flags&FL.QC)return 'O-O-O';
  var t=typeOf(m.piece),dest=sqName(m.to),s='';
  if(t===PAWN){
    if(m.flags&(FL.CAPTURE|FL.EP))s='abcdefgh'[m.from&15]+'x';
    s+=dest;
    if(m.promo)s+='='+SYM[m.promo].toUpperCase();
  }else{
    s=SYM[t].toUpperCase();
    var rivals=[];
    for(var i=0;i<all.length;i++){var x=all[i];if(x.from!==m.from&&x.to===m.to&&typeOf(board[x.from])===t)rivals.push(x);}
    if(rivals.length){
      var sameFile=false,sameRank=false;
      for(var j=0;j<rivals.length;j++){if((rivals[j].from&15)===(m.from&15))sameFile=true;if((rivals[j].from>>4)===(m.from>>4))sameRank=true;}
      if(!sameFile)s+='abcdefgh'[m.from&15];
      else if(!sameRank)s+=(8-(m.from>>4));
      else s+=sqName(m.from);}
    if(m.flags&FL.CAPTURE)s+='x';
    s+=dest;}
  return s;
}
function move(req){
  var from=typeof req.from==='string'?fromName(req.from):req.from;
  var to=typeof req.to==='string'?fromName(req.to):req.to;
  var all=legal(),m=null;
  for(var i=0;i<all.length;i++){var c=all[i];
    if(c.from===from&&c.to===to){
      if(c.promo){if((req.promotion||'q')===SYM[c.promo]){m=c;break;}}
      else{m=c;break;}}}
  if(!m)return null;
  var san=toSAN(m,all);
  make(m);
  var replies=legal(),chk=inCheck(turn);
  m.san=san+(chk?(replies.length?'+':'#'):'');
  hist[hist.length-1].san=m.san;
  return m;
}
function pieces(){
  var out=[];
  for(var s=0;s<128;s++){if(s&0x88){s+=7;continue;}var p=board[s];if(p&&typeOf(p)!==KING)out.push({p:p,s:s});}
  return out;
}
function sqColor(s){return ((s>>4)+(s&15))&1;}
function insufficient(){
  var ps=pieces();
  if(!ps.length)return true;
  if(ps.length===1){var t=typeOf(ps[0].p);if(t===KNIGHT||t===BISHOP)return true;}
  var allB=true,i;
  for(i=0;i<ps.length;i++)if(typeOf(ps[i].p)!==BISHOP){allB=false;break;}
  if(allB){var c=sqColor(ps[0].s),same=true;
    for(i=1;i<ps.length;i++)if(sqColor(ps[i].s)!==c){same=false;break;}
    if(same)return true;}
  return false;
}
function canMate(color){
  var ps=pieces().filter(function(x){return colorOf(x.p)===color;});
  if(!ps.length)return false;
  var i,t;
  for(i=0;i<ps.length;i++){t=typeOf(ps[i].p);if(t===PAWN||t===ROOK||t===QUEEN)return true;}
  if(ps.length===1)return false;
  var bs=ps.filter(function(x){return typeOf(x.p)===BISHOP;});
  if(bs.length===ps.length){var c=sqColor(bs[0].s);
    for(i=1;i<bs.length;i++)if(sqColor(bs[i].s)!==c)return true;
    return false;}
  return true;
}
function status(){
  var moves=legal(),chk=inCheck(turn);
  if(!moves.length)return chk?{over:true,winner:turn===W?'b':'w',reason:'checkmate'}:{over:true,winner:null,reason:'stalemate'};
  if(half>=100)return{over:true,winner:null,reason:'fifty'};
  var cur=keys[keys.length-1],n=0;
  for(var i=0;i<keys.length;i++)if(keys[i]===cur)n++;
  if(n>=3)return{over:true,winner:null,reason:'repetition'};
  if(insufficient())return{over:true,winner:null,reason:'material'};
  return{over:false,check:chk,turn:turn===W?'w':'b'};
}
/* --- Değerlendirme & Arama --- */
var PST={};
PST[1]=[0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0];
PST[2]=[-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50];
PST[3]=[-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20];
PST[4]=[0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0];
PST[5]=[-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20];
PST.kM=[-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20];
PST.kE=[-50,-40,-30,-20,-20,-30,-40,-50,-30,-20,-10,0,0,-10,-20,-30,-30,-10,20,30,30,20,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,20,30,30,20,-10,-30,-30,-30,0,0,0,0,-30,-30,-50,-30,-30,-30,-30,-30,-30,-50];
function evaluate(){
  var score=0,phase=0,wb=0,bb=0,s,p,t,c,idx,v;
  for(s=0;s<128;s++){if(s&0x88){s+=7;continue;}p=board[s];if(!p)continue;t=typeOf(p);
    if(t===QUEEN)phase+=4;else if(t===ROOK)phase+=2;else if(t!==PAWN&&t!==KING)phase+=1;}
  var end=phase<=6;
  for(s=0;s<128;s++){if(s&0x88){s+=7;continue;}p=board[s];if(!p)continue;
    t=typeOf(p);c=colorOf(p);
    idx=c===W?((s>>4)*8+(s&15)):((7-(s>>4))*8+(s&15));
    v=VAL[t];
    if(t===KING)v+=end?PST.kE[idx]:PST.kM[idx];else v+=PST[t][idx];
    if(t===BISHOP){if(c===W)wb++;else bb++;}
    score+=c===W?v:-v;}
  if(wb>=2)score+=30;if(bb>=2)score-=30;
  return turn===W?score:-score;
}
var nodes=0,stopAt=0,aborted=false;
function tick(){if((++nodes&511)===0&&performance.now()>stopAt)aborted=true;return aborted;}
function order(ms){
  for(var i=0;i<ms.length;i++){var m=ms[i];
    m._o=m.captured?VAL[typeOf(m.captured)]*10-VAL[typeOf(m.piece)]:0;
    if(m.promo)m._o+=VAL[m.promo];}
  ms.sort(function(a,b){return b._o-a._o;});
}
function qsearch(alpha,beta,ply){
  if(tick())return alpha;
  var stand=evaluate();
  if(stand>=beta)return stand;
  if(stand>alpha)alpha=stand;
  if(ply>=8)return alpha;
  var caps=legal({captures:true});order(caps);
  for(var i=0;i<caps.length;i++){
    make(caps[i]);var sc=-qsearch(-beta,-alpha,ply+1);undo();
    if(aborted)return alpha;
    if(sc>=beta)return sc;
    if(sc>alpha)alpha=sc;}
  return alpha;
}
function negamax(depth,alpha,beta,ply){
  if(tick())return 0;
  if(half>=100)return 0;
  if(ply>0){var cur=keys[keys.length-1],n=0;
    for(var i=0;i<keys.length;i++)if(keys[i]===cur)n++;
    if(n>=2)return 0;}
  var chk=inCheck(turn),d=depth;
  if(chk&&ply<12)d++;
  var moves=legal();
  if(!moves.length)return chk?-100000+ply:0;
  if(d<=0)return qsearch(alpha,beta,ply);
  order(moves);
  var best=-Infinity;
  for(var j=0;j<moves.length;j++){
    make(moves[j]);var sc=-negamax(d-1,-beta,-alpha,ply+1);undo();
    if(aborted)return 0;
    if(sc>best)best=sc;
    if(sc>alpha)alpha=sc;
    if(alpha>=beta)break;}
  return best;
}
function search(o){
  var maxD=o.depth||3,budget=o.time||500,rnd=o.random||0,t0=performance.now();
  nodes=0;aborted=false;stopAt=t0+Math.max(budget,60);
  var rootMoves=legal();
  if(!rootMoves.length)return null;
  var best=null,bestScore=0,completed=0,scored=[];
  for(var d=1;d<=maxD;d++){
    if(completed===0&&aborted){aborted=false;stopAt=performance.now()+1500;}
    var alpha=-Infinity,iterBest=null,iterScores=[];
    order(rootMoves);
    if(best){var b=best;rootMoves=[b].concat(rootMoves.filter(function(m){return m!==b;}));}
    for(var i=0;i<rootMoves.length;i++){
      var m=rootMoves[i];
      make(m);
      var sc=(rnd>0&&d<=2)?-negamax(d-1,-Infinity,Infinity,1):-negamax(d-1,-Infinity,-alpha,1);
      undo();
      if(aborted)break;
      iterScores.push({m:m,sc:sc});
      if(sc>alpha){alpha=sc;iterBest=m;}}
    if(aborted)break;
    completed=d;if(iterBest)best=iterBest;bestScore=alpha;scored=iterScores;
    if(Math.abs(bestScore)>99000)break;
    if(performance.now()>stopAt)break;}
  if(!best){order(rootMoves);best=rootMoves[0];bestScore=0;}
  if(rnd>0&&scored.length>1){
    var top=scored.filter(function(x){return x.sc>=bestScore-rnd;});
    if(top.length>1&&Math.random()<0.6){var pick=top[Math.floor(Math.random()*top.length)];best=pick.m;bestScore=pick.sc;}}
  return{from:sqName(best.from),to:sqName(best.to),promotion:best.promo?SYM[best.promo]:null,
    score:bestScore,depth:completed,nodes:nodes,time:Math.round(performance.now()-t0)};
}
function evalPosition(o){
  var r=search({depth:o.depth||3,time:o.time||240,random:0});
  if(!r){var st=status();
    if(st.reason==='checkmate')return{cp:turn===W?-99999:99999,mate:0,depth:0};
    return{cp:0,mate:null,depth:0};}
  var cp=turn===W?r.score:-r.score,mate=null;
  if(Math.abs(r.score)>99000){var plies=100000-Math.abs(r.score);mate=Math.max(1,Math.ceil(plies/2))*(cp>0?1:-1);}
  return{cp:cp,mate:mate,depth:r.depth};
}
reset();
return{reset:reset,load:load,fen:fen,fenToGrid:fenToGrid,move:move,undo:undo,legal:legal,
  legalFrom:function(sq){return legal({square:typeof sq==='string'?fromName(sq):sq});},
  status:status,inCheck:function(){return inCheck(turn);},turn:function(){return turn===W?'w':'b';},
  grid:function(){return board.slice();},kings:function(){return{8:kings[8],16:kings[16]};},
  history:function(){return hist.map(function(h){return{san:h.san,from:sqName(h.m.from),to:sqName(h.m.to)};});},
  canMate:canMate,sqName:sqName,fromName:fromName,SYM:SYM,typeOf:typeOf,colorOf:colorOf,
  W:W,B:B,FLAGS:FL,START:START,search:search,evalPosition:evalPosition,half:function(){return half;}};
}