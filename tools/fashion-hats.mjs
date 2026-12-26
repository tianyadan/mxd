// One original silhouette per outfit. Origin at the middle of the 388 × 244
// hat frame, on its top edge. The part floats with the avatar's neck joint.
export function headwear(id,b) {
  const { c,light,main,dark,trim,stone,ink,honey,cream,sun,shine,shade,
    wash,silk,halo,gold,silver,cloth,surface:p,line,oval,dot,place,mirror,clip,rays,
    spark,pearl,gem,jewel,star,bloom,leaf,feather,bow,bell,dangle,chain } = b;
  function visor() {
    p('M-132 130Q-138 190 -84 169Q0 134 84 169Q138 190 132 130Q0 44 -132 130Z',
      wash(103,179,dark,'#424463','#130e2c','#514d6f'),ink,3.5);
    line('M-131 149Q-130 180 -84 163Q0 127 84 163Q130 180 131 149',sun,3.4);
    p('M-104 149Q-24 109 79 133Q-9 109 -104 149',shine,null);
  }
  function band(color=dark) {
    p('M-133 96Q-4 30 133 96L138 142Q0 71 -138 142Z',silk(-128,128,dark,color,light,color,dark));
    line('M-136 140Q0 69 136 140M-133 98Q0 32 133 98',gold(70,143),6);
    mirror(()=>gem(124,120,9));
  }
  function tiara(color=main) {
    p('M-146 165Q-134 63 -72 80L-25 84L0 42L25 84L72 80Q134 63 146 165Q122 115 80 111Q22 99 0 133Q-22 99 -80 111Q-122 115 -146 165Z',
      wash(61,159,light,color,dark),honey);
    mirror(()=>{
      line('M0 131Q56 66 140 151M22 86Q111 50 143 148', gold(67,143),7);
      chain(0,117,120,128,18,3.2);
      dangle(133,142,51);
      pearl(67,110,8);
    });
  }
  function ears(color,inside,fluff) {
    mirror(()=>{
      p('M53 69Q78 22 136 8Q158 57 139 124L112 97Z',wash(4,124,color,color,dark));
      p('M76 67Q91 41 126 25Q143 51 129 103Z',wash(25,93,cream,inside,dark),dark,2);
      p('M81 68L100 71L93 48L119 73L125 55L132 98Z',wash(53,95,cream,fluff),null);
      line('M74 54Q103 19 133 14L140 43',shine,4);
    });
  }
  function crescent(x,y,r,turn) {
    place(x,y,r/26,turn,()=>{
      p('M0 -27C-40 -24 -34 30 0 28Q21 28 27 7C4 29 -26 -8 0 -27Z',gold(-27,28),honey,1.7);
      star(10,-9,12,sun,5,.23);
      spark(-19,-9,7);
    });
  }
  function wave(x,y,r,color) {
    place(x,y,r/50,0,()=>{
      p('M-47 3Q-53 -10 -38 -12Q-36 -25 -20 -22Q-16 -44 8 -38Q25 -32 27 -19Q41 -24 48 -12Q57 0 35 3Z',color,honey,2);
      line('M-20 1Q-16 -20 0 -18C17 -18 10 -4 4 -9',honey,2.6);
    });
  }
  switch(id) {
    case '38':
    case '39': {
      mirror(()=>{
        p('M33 147Q73 108 69 46Q87 57 88 96C106 90 103 27 98 9Q113 14 117 54Q134 37 133 10Q145 34 130 61Q159 55 170 18Q175 57 139 71Q112 79 112 101Q145 81 171 99C136 103 110 111 81 156Z',gold(12,150),honey,3);
        line('M57 140Q117 103 108 45M126 67Q150 65 164 44',cream,4);
        leaf(50,149,81,1.35,main);
        leaf(48,130,68,.73,light);
        chain(0,124,115,136,29,4);
        bloom(80,130,29,cream,5);
        bloom(113,123,21,trim,6);
        if(id==='39') {
          bloom(48,119,19,'#ffe6bb',5);
          dangle(135,137,54,stone);
        } else feather(104,146,65,1.47,trim,honey);
        spark(80,109,10);
      });
      jewel(0,134,31,stone);
      pearl(0,193,8);
      break;
    }
    case '07': {
      p('M-128 127C-189 92 -156 53 -104 42Q0 -21 104 42C156 53 189 92 128 127Z',
        wash(14,124,'#fff',trim,'#b9d9f5','#618ccf'));
      line('M-142 71Q-115 58 -86 52Q0 4 86 52Q114 58 140 71','#88a0ca',2);
      p('M-139 75Q-119 27 26 22Q-64 33 -139 75',shine,null);
      visor(); band(main);
      mirror(()=>{
        chain(23,86,121,119,20,4);
        for(let i=0;i<5;i++) leaf(49+12*i,102+3*i,18,.38,sun,honey);
      });
      dot(0,83,40,gold(42,122),honey,2.4);
      dot(0,83,34,cloth(49,119),dark,2);
      dot(0,66,7,null,sun,4);
      line('M0 73V106M-13 81H13M-21 91Q0 116 21 91',cream,6);
      mirror(()=>p('M24 85L11 89L22 99Z',cream,honey,1));
      spark(-21,49,10); break;
    }
    case '08': {
      ears(main,'#ff947b',cream);
      mirror(()=>{
        p('M105 91Q173 126 146 182L133 173L130 195L105 172Z',cloth(99,182));
        place(139,160,.63,.14,()=>bow(0,0,47,main,sun));
        bell(142,196,16);
      });
      p('M-129 69L-86 77Q-39 31 0 44Q39 31 86 77L129 69L119 105Q144 107 148 142L109 135L97 147L51 129Q32 158 0 162Q-32 158 -51 129L-97 147L-109 135L-148 142Q-144 107 -119 105Z',
        wash(44,163,cream,'#fffef6','#ffd6ad'));
      mirror(()=>{
        p('M13 58Q68 44 83 97Q54 72 36 79ZM30 88L52 91L64 104Z',main,null);
        p('M34 117Q91 49 113 110Q88 85 71 108Q59 125 34 117',dark,null);
        p('M76 121Q105 103 133 124L109 119L109 130Z',main,null);
        line('M24 131L43 128M14 140L30 140',main,3);
      });
      jewel(0,90,16,main);
      p('M-11 139Q0 134 11 139Q0 154 -11 139',ink,null);
      bloom(-117,110,24,light);
      break;
    }
    case '09': {
      oval(0,135,181,44,wash(95,179,main,dark),dark,3.5);
      const cone='M-181 134Q-119 85 -12 25Q-6 16 8 21Q103 73 181 134Q0 85 -181 134Z';
      p(cone,silk(-180,178,dark,main,'#81d49a','#fff299','#689b45',main,dark));
      clip(cone,()=>{
        for(let i=-192;i<=192;i+=16) {
          line(`M0 17L${i} 137`,shade,1.8);
          line(`M0 17L${i+3} 137`,shine,1.4);
        }
        for(let i=0;i<12;i++) line(`M-186 ${40+i*8}q186 -40 372 0`,shade,1);
      });
      line('M-181 134Q0 85 181 134',dark,12);
      line('M-181 132Q0 83 181 132',gold(101,136),5);
      p('M-65 55L0 19L65 55Q0 44 -65 55Z',cloth(13,60));
      jewel(0,30,11,stone);
      place(-134,133,1,0,()=>{
        line('M0 0Q22 -52 110 -86M24 -38L26 -76M50 -55L79 -52',dark,4);
        for(const [x,y,a,h] of [[22,-41,-.24,59],[14,-26,-.91,62],[23,-35,1.53,66],[49,-51,.02,53],[67,-64,1.2,78],[33,-42,1.85,66]]) leaf(x,y,h,a,main,dark);
        dangle(0,0,56); gem(0,0,12);
        p('M-2 63L-15 96L6 99L9 64Z',silk(-15,9,dark,main,light,dark),dark,1.6);
      });
      wave(102,111,25,gold(89,112)); break;
    }
    case '10': {
      place(-18,-1,1,-.12,()=>{
        oval(0,134,159,39,wash(100,176,main,dark),ink,3);
        p('M-119 39Q-128 20 -107 19Q-14 1 104 17Q121 21 117 36L94 129Q0 160 -96 128Z',
          silk(-120,120,dark,main,light,main,dark,main));
        oval(0,30,118,21,wash(11,54,dark,main),ink,2.5);
        line('M-116 29Q-106 65 116 34',gold(28,49),5);
        p('M-106 81Q0 103 103 80L94 127Q0 157 -96 128Z',wash(85,148,'#38bdbc','#124956',dark));
        line('M-102 87Q0 109 101 86M-94 122Q0 148 94 122',sun,2.8);
        chain(-76,96,36,107,29,3.3);
        function cog(x,y,size,clock=false) {
          place(x,y,size/40,0,()=>{
            rays(12,()=>p('M-7 -29L-6 -41H6L7 -29Z',gold(-41,-28),honey,1.8));
            dot(0,0,34,gold(-35,35),honey,2.6);
            dot(0,0,26,clock ? cream : dark,honey,2.7);
            if (clock) {
              rays(12,()=>line('M0 -22V-18',ink,2));
              line('M-12 -10L0 0L13 -17',dark,3);
              gem(0,0,4);
            } else gem(0,0,15);
          });
        }
        cog(4,75,21); cog(81,117,29); cog(44,91,43,true);
        feather(-89,116,101,-.38,stone,dark); gem(-84,111,14);
      }); break;
    }
    case '11': {
      ears('#e7f8ff','#76b1df',cream);
      p('M-151 171Q-161 88 -102 65Q-58 23 -21 34L-36 21Q2 16 17 32L38 12L46 35Q115 33 135 99L149 89L145 115L158 111L152 174L129 177Q66 84 0 115Q-61 83 -129 177Z',
        wash(23,180,cream,light,main,dark));
      mirror(()=>{
        p('M49 89L38 58Q86 61 108 124Q84 101 58 120L40 115Z',cloth(65,122),null);
        p('M51 86Q82 86 88 103Q58 109 51 86',dark,null);
        gem(70,97,5,stone,false);
        p('M105 113Q165 116 155 159L167 153Q161 192 137 208L124 191L112 196Q108 169 117 145Z',silver(107,209));
        dangle(135,169,42);
        for(let i=0;i<5;i++) {
          const x=24+i*22, y=123+i*i*1.68;
          dot(x,y,18,halo(x-2,y-7,25,cream,'#fff',light,'#81a5d1'));
        }
        line('M21 134Q68 118 120 167',dark,2);
      });
      p('M-21 65L-16 44L0 56L19 39L16 74L0 99Z',cream,null);
      p('M-15 101Q0 96 15 101Q0 123 -15 101Z',dark,ink,2);
      jewel(0,130,15,stone); spark(-8,129,7);
      break;
    }
    case '12': {
      p('M-124 121C-143 4 -83 -37 9 91L-18 114Q-92 39 -150 89Q-126 47 -106 55Z',cloth(15,114));
      p('M-13 115C-3 -22 134 -23 155 75Q107 36 93 110L118 132Z',wash(5,119,cream,trim,'#168290',dark));
      mirror(()=>bell(153,84,20));
      p('M-144 139Q-141 62 -69 57Q-41 43 -2 66Q44 40 71 57Q139 60 144 139Q0 80 -144 139Z',
        silk(-141,141,dark,main,light,main,dark,trim,'#99ffe6',trim,dark));
      mirror(()=>{
        p('M2 81L24 130L52 83L80 144L100 100L131 168L148 114Q73 106 2 81Z',
          gold(85,158),honey,1.8);
        gem(81,131,8); bell(131,166,11);
        jewel(77,81,11);
      });
      star(0,92,36); gem(0,92,11);
      break;
    }
    case '13': {
      p('M-140 136C-181 38 -34 -7 40 44Q123 27 152 119L120 157L0 105L-130 166Z',
        halo(-40,67,173,cream,trim,'#aea4da',dark));
      p('M-136 83Q-85 119 6 67Q87 28 142 91Q71 69 -7 102Q-105 166 -136 137Q-166 106 -136 83Z',
        wash(53,143,trim,'#fef9ed','#c2bcf5','#614693'));
      p('M-125 69Q-56 43 24 83Q93 123 141 89Q159 129 128 158Q55 100 -2 109Q-69 60 -125 69Z',
        wash(63,167,light,main,dark));
      line('M-136 130Q-92 143 -9 96M-94 62Q-33 57 13 83Q81 127 143 98',gold(50,150),5);
      mirror(()=>{
        chain(0,103,117,122,32,3.2);
        dangle(119,123,59,stone);
      });
      feather(0,97,99,.52,trim,dark);
      feather(-9,100,102,-.49,stone,dark);
      feather(-6,98,92,0,main,dark);
      gem(5,50,14,stone);
      jewel(0,99,30,stone); spark(-14,103,10);
      break;
    }
    case '14': {
      p('M-123 40Q0 1 123 40L125 127Q0 65 -125 127Z',silk(-121,123,dark,main,light,main,dark));
      line('M-119 44Q3 8 120 44',gold(23,51),9);
      line('M-112 49L-107 94M111 49L105 94',sun,3);
      visor(); band(trim);
      mirror(()=>{
        chain(0,60,104,57,30,3);
        chain(0,74,109,72,38,3);
      });
      feather(-77,112,116,-.76,main,dark);
      feather(-77,96,91,-.22,light,dark);
      gem(-86,111,16,main);
      star(0,66,33); gem(0,66,10,main);
      break;
    }
    case '15': {
      mirror(()=>{
        for (let i=0;i<5;i++) feather(67+13*i,116+12*i,127-24*i,.5+i*.13,i%2===0 ? main : trim,dark);
        p('M0 66Q85 95 132 44L122 78L157 61Q142 106 114 111L143 119L123 128L100 170Q75 135 27 139L0 161',
          silk(0,142,dark,main,light,main,dark),dark,2.4);
        p('M20 102L107 90L77 127Z',dark,trim,2.6);
        p('M38 110L90 98L73 116Z',wash(99,114,cream,stone),null);
        line('M25 132L71 133L101 154L109 122M30 91Q86 91 124 63',silver(71,133),3.6);
        dangle(129,130,54,stone);
      });
      p('M-27 91L0 64L27 91L0 168Z',silk(-26,28,dark,trim,dark,light,dark),ink,2.8);
      jewel(0,80,17);
      break;
    }
    case '16': {
      mirror(()=>{
        p('M75 98Q138 65 136 11L114 41L100 18L103 57L79 71L57 29L57 47L26 37L54 63L56 89Z',
          gold(12,97),honey,2.2);
        line('M125 34Q108 67 71 78M62 73L60 47',cream,2);
        wave(124,124,55,gold(80,125));
      });
      tiara();
      mirror(()=>{
        p('M15 83L58 51L76 92L111 82L99 106L45 121Z',gold(44,116),honey,2);
        jewel(64,90,12,main);
        wave(98,122,28,gold(99,126));
        dangle(150,129,69,stone);
        bell(151,211,12);
      });
      p('M-32 91L-45 28L-17 49L0 7L17 49L45 28L32 91L0 125Z',gold(8,111),honey,2.6);
      gem(0,72,29,main); pearl(0,70,19,'#6feadb'); jewel(0,119,12,stone);
      spark(-11,51,14);
      break;
    }
    case '17': {
      p('M-135 131Q-141 27 -9 35Q125 19 139 128Z',
        halo(-42,44,192,'#eeffae',trim,'#4aac44','#1b7743'),'#285732',3);
      mirror(()=>{
        dot(77,52,42,halo(73,24,65,'#d6ff6b',trim,'#348342'),'#285732',3);
        dot(76,53,31,'#fffef2','#398147',2.5);
        oval(69,54,14,19,'#2c2b33');
        dot(63,46,5.6,'#fff'); dot(74,61,3,cream);
        oval(80,104,18,7,'#f48682');
      });
      line('M-39 81Q0 112 39 81','#1c4935',5);
      p('M-163 130Q-89 101 -59 111Q-22 104 8 113Q62 98 91 112Q140 108 170 132Q195 166 133 169Q103 148 49 155Q32 155 18 142L5 151Q-14 161 -63 153Q-93 170 -146 166Q-186 164 -163 130Z',
        wash(109,170,'#f8ff96',trim,'#329546'),'#285732',3.5);
      line('M-162 139Q-109 121 -47 119M32 122Q97 112 143 134','#fbff9d',4);
      gem(95,140,8,'#b7fafc',false); gem(112,138,4,'#b7fafc',false);
      leaf(-128,114,41,-.87,trim); leaf(-119,115,47,.4,trim); bloom(-131,117,31,cream,7,main);
      break;
    }
    case '18': {
      p('M-149 118C-170 78 -137 28 -67 35Q-6 4 62 33Q150 35 153 101L132 151Q0 93 -128 149Z',
        halo(-51,50,201,light,main,'#db2f51',dark));
      for(let i=0;i<10;i++) {
        const x=-119+i*26;
        oval(x,64+x*x*.002,6,10,cream,null,0,.27);
      }
      for(let i=-6;i<=6;i++) {
        const x=i*23, y=104+i*i*.84;
        oval(x,y,22,19,halo(x,y-9,32,'#fff',cream,'#e1b49e'),honey,1.3);
      }
      function berry(x,y,size,turn) {
        place(x,y,size/30,turn,()=>{
          p('M0 -23C-49 -37 -29 20 -4 30Q0 33 4 30C29 20 49 -37 0 -23',
            halo(-14,-16,49,light,'#fe344d','#b51f43'),dark,2);
          for (let i=0;i<3;i++) for(let k=0;k<4-i;k++)
            oval((k-(3-i)/2)*11,i*11-9,1.7,3,'#ffd39c',honey,.5);
          for(let i=-2;i<=2;i++) leaf(0,-19,27,1.7+.9*i,stone);
          spark(-18,-13,6);
        });
      }
      berry(-39,48,32,-.47); berry(19,50,36,.43); bloom(51,56,19,trim);
      bow(111,127,51,main,sun,.33); berry(110,123,19,.04);
      leaf(-123,124,53,-.84,stone); leaf(-120,130,39,.33,stone); bloom(-116,132,23,cream);
      break;
    }
    case '19': {
      p('M-103 116C-106 87 -113 29 -80 15Q-23 -14 -52 105Z',wash(8,118,trim,'#fff',light));
      p('M-90 92Q-97 32 -70 26Q-54 26 -66 93Z',cloth(16,102),main,1.5);
      p('M30 93C46 21 73 -7 122 25C151 49 153 92 143 124Q86 115 88 56L73 97Z',wash(6,114,trim,'#fff',light));
      p('M50 86Q61 35 92 42Q82 59 68 94Z',cloth(41,99),main,1.2);
      p('M89 53Q100 61 119 91L121 82Q128 99 142 106Q152 96 143 77Q146 115 132 117Q95 112 89 53Z',shade,null);
      p('M-139 162Q-126 52 -6 52Q118 50 139 160L114 134Q0 30 -139 162Z',
        wash(52,161,main,light,dark));
      for(let i=-6;i<=6;i++) pearl(20*i,75+i*i*1.96,6);
      bow(-93,104,67,main,stone,-.31);
      bloom(-95,104,21,stone,6); bloom(105,111,25,main);
      dangle(130,126,61,main); dangle(-133,127,61,main);
      break;
    }
    case '20': {
      mirror(()=>{
        const branch='M84 119Q128 86 115 29M111 82Q144 81 151 44M125 78L155 78L167 62M119 62L92 52L80 30M97 53L96 27';
        line(branch,'#9b514f',13); line(branch,trim,10); line(branch,'#ffdbaf',3.5);
      });
      tiara();
      function shell(x,y,size,turn) {
        place(x,y,size/50,turn,()=>{
          for(let i=-3;i<=3;i++) place(0,0,1,.35*i,()=>{
            p('M0 0Q-25 -52 -7 -62Q26 -73 0 0Z',wash(-64,0,cream,trim,stone),honey,1.1);
            line('M0 -4Q-8 -42 -3 -54',shine,2.7);
          });
          pearl(0,0,17);
        });
      }
      shell(0,100,69,0);
      mirror(()=>{
        shell(103,118,33,.53); pearl(73,103,12);
        star(115,121,28,trim,5,.27);
        gem(113,122,7,stone); dangle(150,119,64,main);
        pearl(88,81,6); pearl(94,71,4); pearl(109,55,7);
      });
      jewel(0,134,12,main); spark(11,87,12);
      break;
    }
    case '21': {
      mirror(()=>{
        for(let i=0;i<4;i++) feather(48+18*i,105+6*i,99-8*i,.14+.11*i,trim,honey);
        for(let i=0;i<3;i++) dangle(121+i*14,120,93-19*i,main);
        p('M16 90Q36 27 90 18L68 40L98 42Q64 54 74 73L88 60L146 31Q145 91 63 94Z',gold(22,90),honey,1.8);
        jewel(52,48,9,stone);
      });
      tiara();
      mirror(()=>{
        chain(15,84,123,69,51,4);
        bloom(124,106,35,main,9); bloom(91,79,26,main,8);
        bloom(88,117,18,trim,8);
        feather(111,109,68,1.31,trim,honey);
        pearl(82,125,7); jewel(120,145,12,stone);
      });
      p('M-35 52L-41 17L-15 32L0 7L15 32L41 17L35 52L0 82Z',gold(9,76),honey,2.4);
      bloom(0,71,45,main,9); bloom(0,71,27,trim,8,stone);
      gem(0,71,12,stone);
      jewel(0,118,13,main); spark(-18,46,9);
      break;
    }
    case '22': {
      ears('#51446c',stone,light);
      p('M-145 160Q-121 35 0 52Q121 35 145 160L128 149Q0 54 -128 149Z',
        wash(49,152,main,dark));
      for(let i=-7;i<=7;i++) {
        const x=i*16, y=67+i*i*1.22;
        oval(x,y,14,20,cloth(y-20,y+18),dark,1.4,-i*.11);
        pearl(x,y+10,4.2);
      }
      mirror(()=>{
        bow(118,113,46,trim,stone,.35);
        dangle(137,134,54,stone);
        bell(137,199,12);
        chain(0,91,113,114,20,3.4);
      });
      crescent(0,77,35,-.28); jewel(0,127,9,stone);
      star(-44,91,10); star(44,91,10);
      break;
    }
    case '23': {
      oval(0,137,185,46,wash(94,184,cream,'#cc8730','#965620'),honey,3.6);
      const brim='M-182 134Q-139 98 -101 93Q-98 23 -3 21Q103 16 104 91Q153 102 182 134Q0 97 -182 134Z';
      p(brim,halo(-43,34,196,cream,'#ffe197','#ce8938','#ffec98'),honey);
      clip(brim,()=>{
        c.setLineDash([5,2,9,2]);
        for(let i=0;i<18;i++) {
          line(`M-182 ${35+i*6}Q0 ${-7+i*6} 182 ${35+i*6}`,i%2?shine:'#aa5e287e',1.8);
        }
      });
      p('M-112 99L-93 67Q-8 49 96 64L109 99Q0 78 -112 99Z',
        silk(-105,110,dark,main,light,main,dark),dark,2);
      line('M-182 134Q0 97 182 134',gold(105,137),6);
      leaf(91,102,79,.34); leaf(103,104,79,1.48); leaf(84,94,64,-.96);
      bow(107,122,56,main,stone,.23);
      bloom(97,86,48,'#ffbe13',16,honey);
      bloom(54,97,25,'#ffc92c',14,honey);
      bloom(144,108,23,'#ffd02c',14,honey);
      break;
    }
    case '24': {
      function butterfly(x,y,r,turn) {
        place(x,y,r/78,turn,()=>{
          mirror(()=>{
            p('M5 0C25 -59 91 -95 88 -65Q90 -32 69 -13Q85 11 48 14Q83 35 60 51Q54 74 34 56Q11 67 6 18Z',
              halo(30,-12,86,light,main,trim,dark),dark,4);
            line('M9 4Q58 -54 80 -63M7 7Q40 -6 68 -14M7 13Q36 35 60 48M33 -24L41 -53M37 1L65 -31M36 30L33 55',dark,2.3);
            line('M5 -3Q40 -69 81 -74Q45 -60 36 -38L21 -22Z',shine,3.4);
            for(const [dx,dy] of [[73,-46],[68,-36],[58,-23],[47,37],[40,43],[55,1]]) pearl(dx,dy,3.9,'#9bbfeb');
            line('M0 -8Q8 -43 20 -42',honey,2);
            gem(19,-41,4);
          });
          jewel(0,6,11); gem(0,-12,8);
        });
      }
      tiara(trim);
      butterfly(0,91,78,0);
      mirror(()=>{
        butterfly(113,123,49,.33);
        dangle(139,148,55,light);
        pearl(83,129,5);
        spark(66,55,10);
      });
      dangle(0,116,25,stone);
      break;
    }
    case '25': {
      function lily(x,y,turn,r) {
        place(x,y,r/25,turn,()=>{
          pearl(0,19,7,sun);
          p('M-28 15Q-19 6 -21 -7C-23 -34 22 -35 21 -6Q19 7 28 15Q24 22 15 16Q9 27 0 17Q-10 27 -15 16Q-21 21 -28 15Z',
            wash(-28,21,main,'#ffffef',cream,'#c5e0e8'),dark,1.6);
          line('M-8 -14Q-15 6 -11 13',shine,3);
        });
      }
      mirror(()=>{
        line('M0 75Q109 6 146 153',dark,9);
        for(let i=0;i<5;i++) {
          const x=i*23, y=61-2*i+i*i*3;
          leaf(x,y,71,-.78+.44*i,main,dark);
          leaf(x,y,69,1.17+.29*i,light,dark);
          lily(x+19,y+20,.17*i,21-i);
        }
        leaf(121,124,63,1.33,main,dark);
        lily(142,142,-.44,27); lily(132,186,.14,17);
        dangle(149,160,53,light);
      });
      bloom(0,69,39,trim,7,stone);
      bloom(-101,114,23,stone); bloom(104,110,25,stone);
      dangle(0,90,39,light); spark(-9,60,11);
      break;
    }
    case '26': {
      mirror(()=>{
        for(let i=0;i<6;i++) feather(57+14*i,109+8*i,135-21*i,.46+i*.13,trim,honey);
        chain(57,79,144,132,36,3.2);
      });
      tiara();
      place(0,74,1,0,()=>{
        rays(16,k=>p(k%2 ? 'M-5 -34L0 -57L5 -34Z':'M-8 -33L0 -68L8 -33Z',gold(-67,-34),honey,1.5));
        dot(0,0,44,gold(-44,44),honey,2);
        dot(0,0,36,halo(-16,-21,68,cream,'#ffc568','#f36c58'),honey,2);
        rays(12,()=>pearl(0,-40,3));
      });
      jewel(0,72,24,stone); spark(-10,52,12);
      mirror(()=>{
        line('M26 108Q81 93 125 57Q128 114 68 114Q91 116 137 96Q115 139 67 128',gold(65,129),5);
        gem(88,104,12,stone); dangle(151,126,63,stone);
        dangle(112,125,33,main); spark(120,70,8);
      });
      jewel(0,135,9);
      break;
    }
    default: throw new Error('No headdress pattern for '+id);
  }
}
