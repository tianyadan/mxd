"""Original arrangements for the rest of the campaign and the winter festival.

Run python3 -B tools/music/chapters.py [loop keys...] from the repo root.
The game streams the checked-in files; none of this runs in the client.
render.py still produces the five existing opening tracks; its instruments,
seeded room IR, circular effect tails and mastering are shared across the set.

Rows are title, tonic MIDI note, mode, bpm, style, soloist, answer, eight
changes, four bars of scale degrees. 0 is the leading tone, 8 the octave.
The phrasing, articulation, bass and fills are played by the style section.
"""
import sys
import numpy as np
from render import Mix, OUTPUT, RATE, TAU, MODES, texture, encode_loop

# All melodies below are written for the game's own scenes.
SCORES = {
    'town': ('瑞雪迎春', 62, 'major', 116, 'festival', 'pipe', 'harp', '14651245', '35323 56865 35321 2232'),
    'meadow': ('露风草甸', 64, 'major', 132, 'skip', 'pizz', 'flute', '16452515', '13235 6885 43246 575'),
    'stage-03-firefly': ('萤灯引路', 66, 'dorian', 116, 'prism', 'harp', 'chime', '14657425', '15325 6843 53268 7543'),
    'stage-03-briar': ('棘丛之下', 58, 'minor', 137, 'clock', 'pizz', 'reed', '16251745', '35135 6327 65423 4231'),
    'boss-03-owl': ('逆行月轮', 61, 'harmonic', 152, 'chase', 'chime', 'pipe', '16751425', '85358 7103 48563 5071'),
    'boss-03-dragon': ('烬火重燃', 56, 'phrygian', 159, 'siege', 'horn', 'muted', '12461721', '12158 642 76121 2531'),
    'stage-06': ('白帆浮空', 62, 'major', 130, 'sail', 'flute', 'horn', '14512645', '1358 6468 7579 8653'),
    'stage-07': ('碧潭照影', 63, 'dorian', 104, 'prism', 'harp', 'reed', '14371457', '5352 6421 3575 2098'),
    'stage-08': ('时计前奏', 65, 'minor', 108, 'clock', 'chime', 'piano', '16741375', '8135 64321 7275 421'),
    'stage-09': ('提灯游萤', 63, 'major', 119, 'waltz', 'marimba', 'flute', '13562451', '3832 357 7245 658'),
    'stage-10': ('潮间嬉戏', 67, 'major', 124, 'tide', 'pulse', 'reed', '16453425', '12356 685 46435 5375'),
    'stage-11': ('帆影旧歌', 60, 'dorian', 118, 'sail', 'reed', 'muted', '14377615', '38543 4614 5653 7232'),
    'stage-12': ('守灯长歌', 64, 'minor', 113, 'waltz', 'horn', 'harp', '17463145', '135 7253 416 6531'),
    'stage-13': ('水纹回音', 65, 'dorian', 99, 'prism', 'piano', 'flute', '16471435', '8513 6546 4532 752'),
    'stage-14': ('竹影对答', 60, 'major', 112, 'bamboo', 'flute', 'oud', '14256415', '56531 6568 2312 53573'),
    'stage-15': ('稻穗摇铃', 65, 'major', 124, 'skip', 'oud', 'marimba', '16251645', '3235 6563 24653 5212'),
    'stage-16': ('枫林来信', 62, 'minor', 115, 'bamboo', 'harp', 'pipe', '14675345', '31352 4642 6156 7532'),
    'stage-17': ('茶山踏月', 67, 'major', 103, 'bamboo', 'piano', 'flute', '14253145', '5365 646 2365 523'),
    'stage-18': ('石阶问天', 65, 'dorian', 120, 'sail', 'pipe', 'horn', '17543765', '85123 7578 52358 654'),
    'stage-19': ('矿灯摇摆', 60, 'major', 139, 'rail', 'muted', 'piano', '14652145', '3356 86423 6531 5675'),
    'stage-20': ('红铜鼓点', 62, 'phrygian', 130, 'hammer', 'oud', 'horn', '12172415', '12135 26431 51352 723'),
    'stage-21': ('街角摆轮', 64, 'major', 128, 'clock', 'pizz', 'marimba', '15463215', '1535 7523 86864 65321'),
    'stage-22': ('悬桥电流', 59, 'dorian', 137, 'pulse', 'pulse', 'piano', '17344537', '51313 5723 35387 6424'),
    'stage-23': ('石梯向日', 63, 'major', 121, 'march', 'muted', 'flute', '14563215', '135 6846 5752 68653'),
    'stage-24': ('星河翻页', 65, 'major', 108, 'prism', 'chime', 'pizz', '16352415', '85312 6365 3575 923'),
    'stage-25': ('镜里舞台', 62, 'harmonic', 136, 'waltz', 'reed', 'pizz', '14516255', '1315 6486 7252 315'),
    'stage-26': ('雪地脚印', 64, 'dorian', 100, 'clock', 'piano', 'chime', '17436517', '13532 7942 4865 357'),
    'stage-27': ('日蚀余辉', 61, 'minor', 126, 'pulse', 'harp', 'muted', '16733574', '85313 6435 72354 3576'),
    'stage-28': ('星树新枝', 63, 'major', 128, 'sail', 'horn', 'pipe', '16452145', '1538 6531 46876 5798'),

    'boss-01': ('破棘花冠', 62, 'harmonic', 149, 'hunt', 'horn', 'pipe', '16751645', '1358 6564 7543 2520'),
    'boss-02': ('封锁铃桥', 57, 'minor', 161, 'machine', 'muted', 'reed', '17461675', '51351 72723 4164 6532'),
    'boss-03': ('根须囚笼', 59, 'harmonic', 143, 'siege', 'reed', 'horn', '14651625', '8313 646 8135 7202'),
    'boss-04': ('逆转沙漏', 60, 'phrygian', 158, 'storm', 'pipe', 'oud', '12471721', '12135 2642 41342 7271'),
    'boss-05': ('冰羽压境', 62, 'minor', 154, 'chase', 'piano', 'horn', '16743657', '83513 65864 7975 6421'),
    'boss-06': ('风暴旋翼', 58, 'minor', 159, 'hunt', 'muted', 'flute', '14374675', '513 6846 7532 727'),
    'boss-07': ('裂镜九尾', 61, 'harmonic', 153, 'chase', 'harp', 'reed', '14561345', '8532 46513 5702 6865'),
    'boss-08': ('终钟倒数', 58, 'minor', 149, 'machine', 'horn', 'piano', '16743547', '3155 686 75275 6412'),
    'boss-09': ('万萤成刃', 63, 'dorian', 162, 'chase', 'pulse', 'flute', '14731745', '58351 6426 7978 3575'),
    'boss-10': ('怒礁暗涌', 60, 'minor', 148, 'storm', 'reed', 'muted', '17463745', '13513 7523 4613 6435'),
    'boss-11': ('决战黑帆', 62, 'harmonic', 160, 'hunt', 'pipe', 'horn', '16541425', '3351 6816 525 4685'),
    'boss-12': ('雾号穿夜', 56, 'minor', 141, 'siege', 'horn', 'piano', '17364715', '8851 757 3532 6186'),
    'boss-13': ('龙啸深渊', 57, 'phrygian', 146, 'siege', 'pipe', 'muted', '12421271', '1215 264 6452 2127'),
    'boss-14': ('竹阵疾影', 62, 'harmonic', 163, 'storm', 'flute', 'oud', '14651545', '13565 468 6164 52512'),
    'boss-15': ('金甲擂鼓', 59, 'dorian', 152, 'machine', 'oud', 'pipe', '17471437', '31518 752 46164 7272'),
    'boss-16': ('狐火连环', 60, 'harmonic', 164, 'hunt', 'harp', 'flute', '14561545', '5135 486 5720 6865'),
    'boss-17': ('月轮飞盏', 62, 'minor', 157, 'storm', 'pizz', 'pipe', '17651475', '53123 7578 6854 5275'),
    'boss-18': ('云龙怒吟', 55, 'phrygian', 154, 'siege', 'muted', 'flute', '12431721', '8131 2642 468 3531'),
    'boss-19': ('机车暴走', 58, 'phrygian', 165, 'machine', 'reed', 'muted', '12174271', '13521 24264 5153 7272'),
    'boss-20': ('牛魔熔火', 55, 'minor', 147, 'machine', 'horn', 'oud', '17436715', '11518 7575 4624 5357'),
    'boss-21': ('猎隼俯冲', 63, 'harmonic', 157, 'chase', 'muted', 'pulse', '16541345', '538 68565 7252 46121'),
    'boss-22': ('雷击水牢', 59, 'phrygian', 168, 'storm', 'pulse', 'horn', '12417241', '15121 246 46432 813'),
    'boss-23': ('巨神苏醒', 57, 'minor', 146, 'siege', 'horn', 'reed', '16374175', '1835 6564 357 7523'),
    'boss-24': ('散落星谱', 63, 'harmonic', 158, 'chase', 'piano', 'pipe', '14516125', '85132 4642 5202 5385'),
    'boss-25': ('假面终场', 58, 'harmonic', 166, 'hunt', 'reed', 'harp', '14516145', '3151 4846 752 1383'),
    'boss-26': ('寒夜狼嗥', 61, 'minor', 150, 'siege', 'pipe', 'chime', '17643157', '818 7297 6861 4642'),
    'boss-27': ('凰羽燃天', 60, 'harmonic', 162, 'chase', 'flute', 'muted', '14651625', '35853 46124 6186 5275'),
    'boss-28': ('寂光之战', 56, 'harmonic', 156, 'siege', 'horn', 'piano', '16453745', '1358 681 4865 7520'),

    'duel-01': ('铁链掠云', 62, 'dorian', 138, 'hammer', 'horn', 'muted', '14731475', '1351 46431 7523 357'),
    'duel-02': ('风车麦浪', 67, 'major', 126, 'skip', 'flute', 'marimba', '15642515', '5321 5752 65356 4685'),
    'duel-03': ('菌伞列车', 65, 'major', 142, 'rail', 'reed', 'pizz', '16452515', '12353 6564 4612 5235'),
    'duel-04': ('风过冰崖', 62, 'minor', 121, 'prism', 'piano', 'harp', '16371745', '5358 6864 3578 7297'),
    'duel-05': ('双镜回廊', 60, 'major', 130, 'prism', 'pulse', 'harp', '16354215', '1538 6835 3532 5725'),
    'duel-06': ('行星摆舞', 64, 'harmonic', 141, 'clock', 'pizz', 'horn', '14516625', '3135 646 5720 8331'),
    'duel-07': ('菌海磷光', 63, 'dorian', 134, 'pulse', 'marimba', 'reed', '17431457', '1315 75273 46431 3572'),
    'duel-08': ('绿叶信使', 65, 'major', 134, 'bamboo', 'pipe', 'piano', '15461345', '1235 5279 4685 6532'),
    'duel-09': ('珍珠泡沫', 60, 'major', 134, 'tide', 'pizz', 'flute', '16423545', '15321 6832 46864 2412'),
    'duel-10': ('流沙倒转', 62, 'phrygian', 143, 'clock', 'oud', 'pipe', '12471241', '1532 26424 4613 727'),
    'duel-11': ('红帆出海', 65, 'dorian', 136, 'sail', 'muted', 'horn', '17431375', '3315 757 4613 3578'),
    'duel-12': ('珊瑚冕旒', 64, 'minor', 122, 'tide', 'reed', 'harp', '14731675', '13513 468 7297 3531'),
    'duel-13': ('竹灯风语', 62, 'major', 123, 'bamboo', 'flute', 'pizz', '14651245', '3568 64653 6531 523'),
    'duel-14': ('暮钟飞落', 59, 'harmonic', 126, 'waltz', 'chime', 'muted', '16452145', '853 6864 461 527'),
    'duel-15': ('霜棱折射', 66, 'dorian', 139, 'pulse', 'harp', 'piano', '13741745', '8513 3576 727 4614'),
    'duel-16': ('糖霜游行', 62, 'major', 137, 'march', 'reed', 'marimba', '16452515', '5356 68531 4648 5795'),
    'duel-17': ('落日汽笛', 57, 'dorian', 147, 'rail', 'muted', 'reed', '14371765', '13535 64216 3575 7520'),
    'duel-18': ('电弧飞驰', 60, 'minor', 148, 'machine', 'pulse', 'horn', '17436745', '15313 7252 4648 3576'),
    'duel-19': ('星图烛影', 65, 'major', 120, 'waltz', 'piano', 'chime', '14563215', '853 6465 5752 656'),
    'duel-20': ('日蚀逆行', 63, 'minor', 151, 'storm', 'muted', 'pipe', '16371745', '38135 6863 357 7275'),
    'duel-21': ('星铃圣诞夜', 65, 'major', 132, 'sleigh', 'chime', 'reed', '14563215', '35568 6468 57975 6885'),
    'duel-22': ('花窗晨露', 64, 'major', 132, 'skip', 'flute', 'pizz', '16542515', '1358 6523 4648 5321'),
    'duel-23': ('鲸歌航标', 60, 'dorian', 125, 'tide', 'horn', 'harp', '14731575', '1532 5765 8153 4735'),
    'duel-24': ('旋轮收获祭', 67, 'major', 138, 'waltz', 'reed', 'flute', '15461245', '5358 674 3235 628'),
    'duel-25': ('赤枫阵鼓', 62, 'minor', 146, 'hammer', 'muted', 'marimba', '16435745', '1853 4274 3532 1725'),
    'duel-26': ('青龙引', 65, 'major', 128, 'bamboo', 'pipe', 'harp', '15645215', '6353 5681 2536 8352'),
    'duel-27': ('乘云起航', 62, 'major', 145, 'sail', 'horn', 'pizz', '14653245', '1586 5852 3475 6859'),
    'duel-28': ('炉心奔涌', 59, 'harmonic', 149, 'machine', 'pulse', 'muted', '16457145', '1835 4857 7752 6435'),
    'duel-29': ('月桂夜曲', 63, 'minor', 124, 'waltz', 'harp', 'piano', '16473215', '831 7585 434 6125'),
    'duel-30': ('浅海琉光', 66, 'major', 136, 'prism', 'marimba', 'chime', '16413525', '5381 6513 4625 7382'),
    'duel-31': ('千樱舞', 60, 'major', 140, 'bamboo', 'pizz', 'pipe', '16453525', '3685 62531 35368 6512'),
    'duel-32': ('白塔圆舞曲', 64, 'major', 144, 'waltz', 'piano', 'pizz', '16254325', '853 6825 431 5678'),
    'duel-33': ('裂谷回声', 60, 'dorian', 148, 'hammer', 'horn', 'muted', '17431475', '1585 7342 1643 5782'),
    'duel-34': ('极光之巅', 66, 'minor', 142, 'prism', 'chime', 'harp', '16457325', '8135 6275 3482 5738'),
    'duel-35': ('山门云涌', 62, 'major', 135, 'bamboo', 'flute', 'pizz', '14623525', '3568 2315 8635 2165'),
    'duel-36': ('星盘脉冲', 61, 'harmonic', 151, 'clock', 'marimba', 'piano', '16423715', '1357 8452 6315 7372'),
}

SCALES = {
    'major': (0, 2, 4, 5, 7, 9, 11),
    'minor': (0, 2, 3, 5, 7, 8, 10),
    'dorian': (0, 2, 3, 5, 7, 9, 10),
    'harmonic': (0, 2, 3, 5, 7, 8, 11),
    'phrygian': (0, 1, 3, 5, 7, 8, 10),
}

# Meter in eighths, swing, rhythm instrument, picking pattern, backbeat.
# A dot in the picking pattern mutes that beat.
PARTS = {
    'skip': (8, .08, 'pizz', '.1.2.3.2', 'clap'),
    'sail': (6, 0, 'harp', '012321', 'snare'),
    'tide': (8, .14, 'marimba', '0.2.1.32', 'tabla'),
    'prism': (8, 0, 'harp', '0312.321', 'wood'),
    'rail': (8, .21, 'piano', '02.313.2', 'snare'),
    'waltz': (6, 0, 'pizz', '..1.2.', 'wood'),
    'bamboo': (8, 0, 'oud', '0.21.3.1', 'wood'),
    'clock': (8, 0, 'pulse', '01320231', 'clap'),
    'pulse': (8, 0, 'pulse', '03021312', 'snare'),
    'hammer': (8, 0, 'oud', '020.130.', 'rail'),
    'march': (8, 0, 'pizz', '0.1.2.1.', 'snare'),
    'storm': (8, 0, 'oud', '01020312', 'tabla'),
    'siege': (8, 0, 'piano', '00.10.20', 'tom'),
    'machine': (8, 0, 'pulse', '00100312', 'snare'),
    'hunt': (6, 0, 'pizz', '030120', 'tom'),
    'chase': (8, 0, 'harp', '01203120', 'snare'),
    'sleigh': (8, .19, 'pizz', '.3.2.1.3', 'clap'),
    'festival': (8, .04, 'oud', '023.12.1', 'wood'),
}
# Strong beats, syncopations, upbeats.
RHYTHMS = {
    8: {
        3: [(0, 2, 4), (0, 3, 6), (0, 1, 4), (0, 4, 5)],
        4: [(0, 1, 3, 4), (0, 2, 4, 6), (0, 1, 2, 4), (0, 3, 4, 6)],
        5: [(0, 2, 3, 4, 6), (0, 1, 2, 4, 5), (0, 1, 3, 5, 6), (0, 1, 2, 3, 4)],
    },
    6: {
        3: [(0, 2, 3), (0, 3, 4), (0, 2, 4), (0, 1, 3)],
        4: [(0, 1, 2, 3), (0, 2, 3, 4), (0, 2, 3, 5), (0, 1, 3, 4)],
        5: [(0, 1, 2, 3, 4), (0, 1, 2, 3, 5), (0, 1, 3, 4, 5), (0, 2, 3, 4, 5)],
    },
}


def festival_fx(mix, start, gong):
    # A little bronze gong, with a soft upward bend, and distant firecrackers.
    t = np.arange(RATE * 2) / RATE
    if gong:
        phase = TAU * 260 * (t + .011*np.exp(-9*t))
        metal = sum(np.sin(phase*k)*np.exp(-(2.9+k)*t) for k in (1, 1.45, 1.89, 2.46, 3.27, 4.5))
        mix.place(start, metal*np.minimum(1, t*220), .058, -.36, .35, .16)
    else:
        pop = texture(t, mix.rng, 680, 6100)*np.exp(-29*t) + np.sin(TAU * 140*t)*np.exp(-34*t)
        for n in (.02, .17, .3, .61, .92, 1.15, 1.31, 1.33):
            mix.place(start+n, pop, .082, .25+n*.22, .49, .36)


def arrange(key):
    title, tonic, mode, bpm, style, lead, reply, changes, motif = SCORES[key]
    meter, swing, picked, pattern, beat = PARTS[style]
    scale = SCALES[mode]
    boss = key.startswith('boss-')
    # No random arrangement decisions. Seeds only affect detuning and room sound.
    seed = sum((i+1)*ord(c) for i, c in enumerate(key))
    mix = Mix(seed, bpm, meter, swing)

    def pitch(degree):
        octave, step = divmod(degree-1, 7)
        return tonic + 12*octave + scale[step]

    for bar in range(16):
        start = bar * meter
        bridge = 8 <= bar < 12
        fill = bar % 4 == 3
        root = int(changes[bar % 8])
        if bridge:
            root = int(changes[(bar+2) % 8])
        bass = pitch(root) - 24
        if bass < 33:
            bass += 12
        if bass > 47:
            bass -= 12
        chord = sorted((pitch(root+i)-tonic+5) % 12+tonic-5 for i in (0, 2, 4))
        chord.append(chord[0]+12)
        # Step the second statement to the new harmony. The answering phrase
        # reflects the contour in the bridge and the last four bars resolve.
        phrase = (3-bar % 4 if bridge else bar % 4)
        notes = list(map(int, motif.split()[phrase]))
        shift = (root-int(changes[phrase])+3) % 7 - 3
        if bridge:
            notes = [10-n for n in notes]
        positions = RHYTHMS[meter][len(notes)][(seed+phrase+int(bridge)) % 4]
        if style == 'festival':
            positions = ((0, 1, 2, 4, 5), (0, 1, 2, 4, 6), (0, 2, 3, 4, 5), (0, 1, 2, 4))[phrase]
        solo = reply if bridge or bar in (6, 7) else lead
        amp = .415 if solo in MODES or solo == 'pulse' else .296
        for i, degree in enumerate(notes):
            t = positions[i]
            note = pitch(degree+shift)
            if i == 0 or bar == 15 and i == len(notes)-1:
                note = min([n+octave for n in chord[:3] for octave in (-12, 0, 12)],
                           key=lambda n: abs(n-note))
            if note < 58:
                note += 12
            if note > 81:
                note -= 12
            if bar == 15 and i == len(notes)-1:
                note = tonic + 7
            duration = (positions+(meter,))[i+1]-t
            if duration >= 2 and i > 0 and style in ('bamboo', 'festival'):
                mix.note(solo, start+t-.16, note+2, .095, amp*.48, -.08)
            mix.note(solo, start+t, note, duration*(.71 if boss else .89), amp*(1 if t % 2 == 0 else .88),
                     -.08 if not bridge else .28, .12)
            if bar >= 12 and t % 2 == 0:
                mix.note('strings' if boss else 'piano', start+t, note-12, duration*.77, .112, -.3)
        if fill or bridge:
            for i in range(3):
                mix.note('harp' if boss else 'chime', start+meter-1.5+i*.5, chord[2-i]+12,
                         .55, .109 if boss else .082, .52, .11)

        def hits(voice, times, gain, pan=0):
            for t in times:
                mix.hit(voice, start+t, gain if t % 2 == 0 else gain*.79, pan)

        if not bridge or boss:
            for i, n in enumerate(pattern):
                if n != '.':
                    mix.note(picked, start+i, chord[int(n)], .81, .18 if boss else .16, -.46, .064)
                if style == 'waltz' and i in (2, 4) or style in ('skip', 'sleigh') and i % 2:
                    mix.note('pizz', start+i, chord[0], .71, .17, .4)
        if boss or bar >= 4 or style in ('sail', 'prism', 'waltz'):
            for j, n in enumerate(chord[:3]):
                pad = 'choir' if style in ('siege', 'prism', 'sleigh') or bridge else 'strings'
                mix.note(pad, start+j*.04, n, meter-.3, .091 if boss else .07, [.6, -.52, .28][j])
        if boss and (not fill or bar >= 12):
            # Double the pedal in short low bowed strings, brass downbeats and
            # sixteenth-note surges. A final roll leads back to the first bar.
            for t in range(meter):
                mix.note('strings', start+t, bass+12+(7 if t == meter-1 else 0),
                         .61, .168 if t in (0, meter//2) else .111, .28)
                if t % 2 and bar >= 4:
                    mix.note('pizz', start+t+.5, bass+24, .31, .131, .49)
            if bar % 2 == 0:
                mix.note('horn', start, bass+12, 2.18, .175, .14)
            hits('tom', [0, meter/2], .32, -.08)
            hits('hat', [t+.5 for t in range(meter)], .053, -.48)
        if style in ('sail', 'hunt', 'waltz'):
            steps = [0, 3, 5] if style != 'waltz' else [0, 4]
            hits('shaker', [1, 2, 4, 5], .053, .38)
            hits(beat, [3] if style != 'waltz' else [2, 4], .195)
        elif style in ('rail', 'clock', 'machine', 'march'):
            steps = [0, 2, 4, 6]
            hits(beat, [2, 6], .22)
            hits('hat', [0, 1, 3, 4, 5, 7], .068, -.51)
            if style == 'rail':
                hits('rail', [1, 1.5, 5, 5.5], .14, .4)
                if fill:
                    hits('steam', [4], .09, .35)
            elif style != 'march':
                hits('tick', [1, 3, 5, 7], .114, .49)
            elif fill:
                hits('snare', [6.5, 7, 7.5], .17, .17)
        elif style in ('tide', 'hammer', 'storm', 'bamboo', 'festival'):
            steps = [0, 3, 6]
            hits(beat, [0, 2.5, 4, 5, 7], .173, .25)
            hits('shaker', range(meter), .057, -.54)
            hits('tom', [0, 3, 6], .228)
            if style == 'festival':
                if bar % 8 == 0 or bar == 14:
                    festival_fx(mix, start, bar != 14)
                hits('clap', [2, 6], .152)
                if fill:
                    hits('tabla', [4, 5.5, 6, 6.5, 7], .209, -.23)
        else:
            steps = [0, 3, 4.5, 6] if style in ('pulse', 'chase') else [0, 4, 6]
            hits(beat, [4] if style in ('siege', 'prism') else [2, 6], .19)
            hits('shaker', [1, 3, 5, 7], .087, -.4)
            if style == 'sleigh':
                hits('bells', [0, 2, 3, 4, 6, 7], .11, .39)
                if bar % 2 == 0:
                    mix.note('chime', start, chord[1], 3, .197, -.39, .21)
        for i, t in enumerate(steps):
            n = bass + (0, 7, 12, 7)[i]
            if style == 'rail':
                n = min(chord, key=lambda x:abs(x-(bass+12+i*3))) - 12
            mix.note('bass', start+t, n, 1.66, .366)
        hits('kick', steps if boss or style == 'pulse' else steps[:2], .453 if boss else .345)
        if bar % 4 == 0:
            hits('ride', [0], .107 if boss else .068, -.46)
        if fill and boss:
            hits('snare', [meter-2, meter-1.5, meter-1, meter-.5], .172, .28)
            hits('steam', [meter-2], .12, -.36)
        elif fill and style in ('prism', 'tide', 'sail'):
            hits('steam', [meter-2], .046, .46)
    return title, mix.master()


if __name__ == '__main__':
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for key in sys.argv[1:] or SCORES:
        title, samples = arrange(key)
        encode_loop(OUTPUT/(key+'.mp3'), title, samples, '64k')
