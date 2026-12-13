export const cosmos = [cat,jester,wolf,phoenix,tree];

function cat({ at, p, oval, line, orb, gem, clip, ear, star, eye, paw, nose, gleam },small) {
  const fur = small ? 'lilac' : 'night';
  const tail='M288 475C520 572 536 202 417 288Q386 302 415 344';
  line(tail,'#250f43',61); line(tail,'#673cb3',53); line(tail,'#a963ef',27);
  line(tail,'#e5a9fa',7);
  star(416,336,46,'sun',-15);
  if(!small) {
    const cape=p('M132 313Q331 218 390 344Q420 425 519 473L444 475L462 521Q352 502 306 451L226 496L159 469L122 503L60 453Z','violet');
    clip(cape,()=>{
      p('M145 305Q370 258 398 415L458 410Q451 477 482 510Q336 491 296 437Z','night');
      line('M335 367Q423 487 460 504M403 408L503 477','#ffd55d',7);
      for (const [x,y] of [[382,428],[415,459],[368,456],[452,449]]) star(x,y,10,'#bafdfa');
    });
  }
  oval(230,418,119,95,fur);
  paw(166,498,.85,'snow');
  paw(294,500,.88,'snow');
  p('M105 320Q112 381 198 455L215 426L236 474L260 427L282 441L330 315Z','snow');
  if(!small) {
    p('M83 325Q204 365 368 304L334 391L314 369L305 409L262 389L212 439L157 396L130 412Z','gold');
    gem(214,401,27,'violet');
    paw(325,409,.71,'snow');
  }
  ear(103,209,1.31,fur,'pink',-10,true);
  ear(333,175,1.41,fur,'pink',20);
  p('M65 257Q52 114 239 127Q362 128 382 237L400 224L390 252L414 257Q394 345 231 360Q98 365 35 284L64 288L38 242Z',fur,5);
  p('M80 287Q163 298 175 261Q229 307 344 276Q333 360 206 359Q84 358 80 287Z','snow',2);
  eye(116,250,1.04,'sky',true,!small);
  eye(264,237,1.33,'sky',false,!small);
  nose(178,293,.97);
  for(const d of ['M280 292L394 269M283 307L388 322','M103 302L14 287M99 316L20 334']) line(d,'#ffeaaf',3);
  if(small) {
    star(185,207,33,'sun',-6);
    p('M94 345Q227 390 328 322L312 369Q196 423 98 377Z','violet');
    orb(196,391,30,'gold');
    return;
  }
  const hat=p('M81 158Q144 -4 372 -21Q296 25 320 144Z','blue',5);
  clip(hat,()=>{
    p('M62 156L173 5L250 32L328 0Q235 69 254 138Z','violet',0);
    for (const [x,y,r] of [[232,48,16],[289,13,8],[204,80,7],[299,75,9],[264,65,6]]) star(x,y,r);
  });
  p('M93 132Q227 67 329 98L336 137L102 172Z','rose');
  p('M20 171Q231 74 422 141L371 186Q180 150 48 212Z','blue',5);
  p('M27 189Q238 114 419 159L398 183Q214 148 34 217Z','gold');
  gem(188,143,31,'sky');
  star(366,-10,27,'sun');
  at(72,409,1,-27,()=>{
    orb(0,0,70,'violet',5);
    oval(0,0,96,20,'#ffffff00',6,0,'#ffea70');
    star(-5,-19,33,'ice');
    gleam(-33,-36,15);
    star(85,22,14,'sun');
  });
  paw(88,468,.79,'snow');
}

function jester({ at, p, mirror, oval, line, orb, clip, gem, eye, grin, star, gleam },small) {
  if (!small) {
    mirror(244,303,()=>{
      p('M20 -38Q110 -171 169 -59Q167 71 286 162L219 154L215 208Q151 213 100 127L54 147Z','red');
      p('M94 29Q172 160 278 158L225 168L213 207Q143 208 92 130Z','violet');
      line('M119 13Q191 156 266 151L213 158L209 192Q145 170 133 130','#ffde72',7);
      star(150,112,15,'sun');
      star(186,149,11,'sun');
    });
  }
  const ball = small ? 84 : 69;
  const sphere=oval(229,468,ball,ball,'red',4);
  clip(sphere,()=>{
    p('M135 429Q239 513 326 435L325 518Q183 531 148 461Z','sun',2);
    star(250,472,24,'violet',8);
    gleam(187,436,13);
  });
  mirror(244,387,()=>{
    p('M50 -18Q145 16 194 -37Q196 51 47 52L13 36Z','violet');
    orb(187,-29,17,'gold');
    p('M70 32L60 -9L112 -2L133 43Z','gold');
  });
  oval(239,344,117,91,'red');
  const tunic=p('M158 275L296 253L349 397Q239 431 130 395Z','violet');
  clip(tunic,()=>{
    for(const x of [160,226,292]) for(const y of [317,385]) at(x,y,1,5,()=>p('M0 -35L34 0L0 35L-34 0Z','sun',1));
  });
  mirror(231,298,()=>{
    oval(142,24,87,33,'blue',4,19);
    oval(204,31,21,45,'gold',4,14);
    orb(227,42,37,'ivory');
    orb(205,14,16,'ivory',2);
  });
  for(let i=-3;i<=3;i++) at(228,246,1,i*18,()=>oval(0,74,33,49,'ivory',3));
  gem(223,355,24,'red');
  p('M56 197Q76 71 233 76Q408 71 393 226Q364 319 212 326Q66 322 56 197Z','ivory',5);
  if (!small) {
    p('M56 136L184 164L386 124L343 184Q372 257 285 270L241 256L182 274L144 262Q58 282 56 216L25 174Z','gold');
    p('M58 171L186 190L341 147L319 197Q327 254 273 253L229 244L176 264L125 254Q45 267 70 200Z','night',3);
    for (const [x,y] of [[65,204],[319,219],[338,193]]) orb(x,y,9,'sun',2);
  }
  p('M212 200L282 103L325 203L257 286Z','violet',2);
  eye(117,220,1.03,'rose',true,!small);
  eye(263,207,1.24,'sun');
  grin(184,274,.9);
  orb(177,237,22,'red');
  for (const x of [88,311]) star(x,255,17,'rose',-11);
  if(!small) {
    p('M157 129Q158 -79 289 -61Q382 -55 376 18Q296 -28 289 106Z','blue',5);
    star(364,11,31,'gold',9);
    star(248,23,17,'sun');
  }
  mirror(213,135,sign=>{
    const color=sign<0?'red':'violet';
    p('M-14 0Q29 -148 148 -112Q271 -93 268 71Q174 -42 137 29Z',color,5);
    p('M115 -113Q213 -124 256 7Q204 -61 132 -45Z',sign<0?'violet':'red',3);
    line('M139 -106Q201 -96 233 -42','#ffce71',6);
    orb(266,75,28,'gold');
    line('M246 88Q260 67 285 69','#7c390c',4);
  });
  p('M44 119L99 99L171 115L202 75L266 105L322 67L383 96L388 172L303 132L244 158L183 138L127 173L55 161Z','gold');
  gem(187,117,24,'sky');
  if (!small) for(const [x,y,a,color] of [[-16,279,-17,'red'],[459,266,17,'violet'],[505,238,26,'red']]) {
    at(x,y,.88,a,()=>{
      p('M-29 -41H29V41H-29Z','ivory');
      gem(0,0,19,color,0,false);
      orb(-18,-29,5,color,1);
      orb(18,29,5,color,1);
    });
  }
}

function wolf({ p, at, oval, line, clip, gem, star, ear, eye, nose, paw, gleam },small) {
  function crystal(x,y,s,angle) {
    at(x,y,s,angle,()=>{
      p('M-19 3L-33 -98L-7 -164L30 -117L26 -9Z','ice',3);
      p('M-7 -164L-19 -99L30 -116Z','#fffaffcb',0);
      p('M-16 -99L26 -115L17 -12L7 -39Z','blue',0);
      line('M-16 -22L-17 -98L-7 -160M-30 -100L-17 -98L29 -115','#ecffff',2.5);
    });
  }
  const coat=small ? 'snow' : 'steel';
  const tail=p('M367 342Q484 317 501 183L523 218L540 187Q609 330 462 409L398 435Z','ice',5);
  clip(tail,()=>{
    p('M401 312L487 319L465 297L517 299L509 273L580 253L553 161L466 160Z','snow',2);
    star(527,250,20,'#fff');
  });
  if(!small) for(let j=0;j<5;j++) crystal(228+44*j,340+j*8,1.14-j*.04,17+j*12);
  for(const [x,y,a] of [[156,474,9],[362,474,-9],[449,479,-22],[261,491,-6]]) {
    at(x,y,1,a,()=>{
      p('M-27 -126L52 -109L19 3L-33 3Z',coat);
      if(!small) p('M-43 -64L0 -40L46 -69L28 -3L-18 5Z','blue');
      paw(-11,9,.79,'snow','sky');
    });
  }
  oval(323,366,145,82,coat,4,-5);
  if(!small) {
    p('M329 306L392 309L430 335L396 328L414 347L380 343L388 358L340 330Z','snow',2);
    for(const [x,y] of [[393,375],[443,358],[365,395]]) star(x,y,13,'#e6ffff',12);
  }
  p('M135 272Q119 374 72 371L115 393L97 419L147 407L175 469L204 441L235 463L252 427L290 449L283 401L330 403L293 303Z','snow');
  if (!small) {
    p('M121 321L178 388Q325 334 357 277L316 354L185 437L109 358Z','blue');
    p('M113 336L187 401L326 327L296 370L182 433Z','gold');
    gem(184,413,27,'sky');
    for(let j=0;j<4;j++) crystal(280,255,1.26-.1*j,7+j*28);
  }
  ear(101,189,1.16,coat,'night',-9,true);
  ear(268,175,1.38,coat,'night',16);
  p('M45 246Q72 105 221 133Q303 137 329 207L377 193L352 234L404 224L361 276L382 292L294 308L302 336L265 327Q176 397 53 310Z',coat,5);
  p('M121 230Q153 176 179 151Q225 196 286 189Q308 236 359 249Q231 274 216 319L159 293Z','blue',2);
  p('M49 251Q29 267 1 271Q47 372 162 347Q221 324 315 292Q221 302 164 246L136 283Z','snow',3);
  eye(88,224,.88,'sky',true,!small);
  eye(219,226,1.24,'sky',false,!small);
  nose(41,287,1.33,false);
  line('M66 322Q110 345 164 313','#231d45',5);
  p('M128 331L145 347L157 318Z','ivory',2);
  if(!small) {
    p('M39 166L133 183L175 121L209 173L311 144L269 185L139 227L78 183Z','gold');
    gem(147,172,25,'sky',-6);
    star(390,211,18,'#fff');
    gleam(287,264,12);
  }
}

function phoenix({ at, p, oval, line, star, gem, paw, flame, eye, feather, gleam, mirror },small) {
  if(!small) {
    at(252,164,1,0,()=>{
      for (let j=0;j<16;j++) at(0,0,1,j*22.5,()=>p('M-14 -140L0 -180L14 -140Z','gold',3));
      for(const [r,w,c] of [[144,15,'#83273b'],[144,9,'#ffc840'],[142,3,'#fffbb2'],[127,6,'#fb9638']]) {
        oval(0,0,r,r,'#ffffff00',w,0,c);
      }
    });
    for(let i=-3;i<=3;i++) {
      at(264,337,1,i*25,()=>{
        flame(0,41,1.38,'red',180);
        gem(0,139,17,'sky',180,false);
      });
    }
  }
  mirror(259,284,()=>{
    at(75,17,small ? .61 : 1,small?39:-9,()=>{
      for(let i=0;i<6;i++) feather(20,0,1.87-.11*i,i%2?'red':'orange',20+i*22,1.91);
      for(let i=0;i<5;i++) feather(3,2,1.29-.08*i,'sun',38+i*23,1.53);
      if (!small) {
        p('M-25 36Q-2 -42 107 -105L101 -62L148 -59L106 -23L124 4L78 9L73 29Z','gold');
        p('M7 18Q29 -34 84 -65L74 -39L109 -37L68 -19L79 -1Z','red',2);
        gem(45,-11,23,'sky',27);
      }
    });
  });
  paw(197,450,.69,'gold','bronze');
  paw(313,449,.72,'gold','bronze');
  oval(262,347,122,110,'orange',5);
  for (let i=-2;i<=2;i++) feather(239,316,1.08,'sun',180+i*24,1.46);
  if(!small) {
    p('M89 259L240 322L368 243L331 343L232 393L123 348Z','red');
    line('M122 314L236 371L333 315','#ffdd54',11);
    gem(233,367,28,'sky');
    for(let i=0;i<3;i++) flame(221,149,1.21-i*.08,'red',-16+i*36);
  } else {
    flame(229,174,1.19);
  }
  p('M77 243Q62 126 210 116Q304 104 353 161L401 130L365 192L414 170L372 234L399 221Q357 299 283 307L211 345L128 296Z','orange',5);
  p('M74 211L124 179Q164 199 199 199Q271 138 330 167L367 202L316 216L353 230L285 277L286 291L220 319L203 307L178 324L119 281Z','ivory',2);
  eye(132,221,1.04,'red',true,!small);
  eye(265,211,1.35,'red',false,!small);
  p('M145 261Q180 231 224 252Q187 273 176 307Q148 293 145 261Z','gold');
  gleam(175,259,11);
  if(!small) {
    p('M70 155L189 185Q215 141 336 137L316 174Q248 169 191 221Q109 170 97 197Z','gold');
    gem(190,162,24,'red');
  } else star(190,175,29,'sun');
}

function tree({ p, at, mirror, oval, line, orb, gem, star, eye, grin, paw, leaf, gleam },small) {
  const cluster=(x,y,s,fill)=>{
    at(x,y,s,0,()=>{
      for(let i=-2;i<=2;i++) leaf(0,0,.89+Math.cos(i)*.23, i%2?fill:'tide',i*44,1.28);
      star(0,-45,15);
      orb(2,-11,12,'sun',2);
    });
  };
  if(small) {
    paw(148,462,.94,'bark'); paw(339,459,.93,'bark');
    p('M79 375Q20 235 158 199L207 177Q323 124 387 232Q504 370 371 449Q174 522 79 375Z','violet',5);
    p('M159 242Q265 198 355 270Q305 217 253 200L248 92L201 95L195 177L110 231Z','bark');
    cluster(227,151,1.36,'jade');
    eye(142,323,1.33,'sky',true,false);
    eye(289,315,1.61,'sky',false,false);
    grin(208,390,.88,false);
    star(211,254,30,'sun');
    for(const [x,y] of [[116,384],[348,374],[376,306]]) star(x,y,13);
    return;
  }
  // Orbit behind the canopy, exposed between the forks of the tree.
  at(255,192,1,-15,()=>{
    oval(0,0,211,183,'night',5);
    for(let j=0;j<16;j++) at(0,0,1,j*22.5,()=>star(0,-155,11,j%2?'#fffdd8':'#b9efff'));
    oval(0,0,286,123,'#ffffff00',11,0,'#853145');
    oval(0,0,286,123,'#ffffff00',6,0,'#ffdf71');
    orb(285,0,21,'rose');
    orb(-277,24,23,'sky');
  });
  mirror(255,269,()=>{
    const branch='M19 -27C38 -100 152 -66 159 -175M107 -85Q207 -55 235 -134M102 -85Q79 -115 94 -162';
    line(branch,'#361331',49);
    line(branch,'#a94539',39);
    line(branch,'#f2ac54',14);
    line(branch,'#ffea88',5);
    cluster(219,-99,.95,'jade');
    cluster(143,-158,1.08,'violet');
    cluster(59,-147,.88,'jade');
    p('M22 96Q102 117 141 198L209 236L121 232L80 188L102 253L46 237L18 204L5 169Z','bark',5);
    p('M15 122L114 139L126 193L91 189L56 188Z','gold');
    line('M53 179L89 237M106 165Q120 204 157 219','#ee8c5f',5);
    const arm = 'M95 -20Q207 -12 201 80';
    line(arm,'#32132e',87);
    line(arm,'#ba6044',72);
    line(arm,'#ffa463',12);
    at(211,118,1,-5,()=>{
      paw(0,17,1.36,'bark','gold');
      p('M-92 -4L-67 -74Q6 -112 80 -70L97 -2L39 -21L-5 0L-43 -22Z','gold');
      p('M-73 -23L-65 -63L6 -79L70 -57L79 -26L31 -48L0 -17L-25 -48Z','night');
      gem(2,-40,24,'sky');
      cluster(35,-66,.74,'jade');
    });
  });
  p('M124 284L361 215L392 331L347 402L305 431L268 487L232 463L212 489L142 428L87 343Z','bark',5);
  p('M75 269Q160 370 205 353Q339 321 388 233L371 351L339 316L309 391L235 429L144 396L129 332L109 343Z','gold');
  p('M115 297L231 356L356 275L323 347L221 409L147 348Z','night',3);
  orb(223,383,59,'violet',4);
  star(222,376,46,'sun');
  oval(223,383,73,17,'#fff00000',5,-16,'#fff3a9');
  p('M113 179Q216 88 359 149L418 125L373 208L398 188L376 245L321 288L302 316L259 307L219 342L168 321L137 281L92 250L65 164Z','bark',5);
  p('M76 194Q135 166 196 210Q285 149 368 171L351 246L279 274L230 309L176 295L143 266L100 248Z','night',3);
  eye(132,222,1.09,'sun',true);
  eye(263,211,1.37,'sun');
  p('M75 135L154 153L189 118L225 167L373 109L332 169L256 184L194 222L150 195L106 191Z','gold');
  gem(191,155,29,'jade');
  p('M199 253Q233 207 286 249Q310 275 349 262Q312 321 241 284L225 317L210 285Q126 332 85 264Q126 283 158 255Q187 239 199 253Z','ivory');
  line('M196 259Q149 301 108 279M221 248Q299 291 317 277','#d08864',4);
  orb(215,63,64,'blue',5);
  star(213,60,47,'sun');
  oval(215,63,119,19,'#ffffff00',6,-13,'#fff491');
  gleam(192,36,13);
}
