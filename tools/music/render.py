"""Render the five original battle loops. No samples or soundfonts.

From the repo root, run python3 -B tools/music/render.py [stage numbers].
Requires NumPy, SciPy and FFmpeg with libmp3lame. Output is already checked
in; game builds do not need these tools.
"""
import json
import math
import re
import subprocess
import sys
from pathlib import Path
from uuid import uuid5, NAMESPACE_URL

import numpy as np
from scipy.signal import butter, sosfilt, oaconvolve
from score import CHORDS, SCORES

RATE = 44100
OUTPUT = Path(__file__).resolve().parents[2] / 'assets/resources/audio'
TAU = 2 * math.pi


def pitch(name):
    scale = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
    return 12 * (int(name[-1]) + 1) + scale[name[0]] + name.count('#') - name.count('b')


def texture(t, rng, low, high):
    noise = rng.standard_normal(t.size)
    filtered = sosfilt(butter(2, [low, high], 'bandpass', fs=RATE, output='sos'), noise)
    return filtered / filtered.std()


# Modal ratios, initial amplitude, decay exponent. Harder materials keep the
# high, nonharmonic partials longer. Pizzicato and oud share a pluck transient.
MODES = {
    'chime': [(1, 1, 2.7), (2.006, .29, 3.4), (2.98, .13, 5), (4.16, .14, 9), (5.47, .11, 11)],
    'marimba': [(1, 1, 7), (3.99, .29, 17), (9.86, .17, 41)],
    'harp': [(1, 1, 3.8), (2, .5, 6), (3.003, .18, 10), (4.02, .15, 10), (6.03, .14, 24)],
    'pizz': [(1, .93, 10), (2, .58, 16), (3, .31, 26), (4, .23, 33), (5.01, .22, 35)],
    'oud': [(1, .79, 6), (2, .67, 9), (3.01, .39, 17), (4, .23, 22), (6, .14, 28), (7, .17, 29)],
    'piano': [(1, 1, 2.9), (2.001, .46, 3.4), (3.008, .19, 7), (4.02, .12, 14)],
    'bass': [(1, 1, 2.2), (2, .48, 3.9), (3, .28, 6.5), (4, .12, 9), (5, .08, 16)],
}
WINDS = {
    'reed': (.93, .06, .39, .03, .17, .02, .06),
    'muted': (.68, .46, .32, .23, .12, .07),
    'flute': (.97, .24, .09, .04),
    'bird': (.95, .14, .03),
    'pipe': (.91, .44, .19, .11, .03, .08),
    'horn': (.65, .47, .27, .14),
}


def synth(voice, note, length, rng):
    release = {'chime': 1.5, 'harp': .55, 'piano': .6, 'strings': .41, 'choir': .69,
               'bass': .05, 'pizz': .10, 'marimba': .21, 'pulse': .12}.get(voice, .095)
    t = np.arange(round(RATE * (length + release))) / RATE
    freq = 440 * 2 ** ((note - 69 + rng.normal(0, .017)) / 12)
    phase = TAU * freq * t
    if voice in MODES:
        attack = .003
        tone = sum(amp * np.cos(phase * ratio) * np.exp(-decay * t)
                   for ratio, amp, decay in MODES[voice] if ratio * freq < 15500)
        if voice == 'chime':
            tone += .32 * np.cos(phase * 1.0025) * np.exp(-2.9 * t)
        if voice == 'oud':
            tone += .32 * np.cos(phase * .996) * np.exp(-7 * t)
        if voice in ('pizz', 'oud', 'bass'):
            tone += .19 * texture(t, rng, 950, 3500) * np.exp(-170 * t)
        if voice == 'bass':
            attack = .009
    elif voice in WINDS:
        attack = .023 if voice != 'horn' else .068
        # Finger transitions and breath vibrato approach the intended pitch.
        depth = .0037 * np.minimum(1, t * 4)
        dev = depth * np.sin(TAU * rng.uniform(4.6, 5.4) * t) - .016 * np.exp(-80 * t)
        if voice == 'bird':
            dev += .10 * np.exp(-16 * t)
        if voice == 'pipe' and length > .25:
            dev -= .105 * np.exp(-1100 * (t - .038) ** 2)
        phase += TAU * freq / RATE * dev.cumsum()
        tone = sum(a * np.sin(phase * i) for i, a in enumerate(WINDS[voice], 1))
        tone += texture(t, rng, 1600, 4600) * (.022 + .08 * np.exp(-60 * t))
        tone *= (.78 + .22 * np.exp(-5 * t))
    elif voice in ('strings', 'choir'):
        attack = min(.19, length / 3)
        tone = np.zeros_like(t)
        timbre = [1, .49, .31, .14, .075] if voice == 'strings' else [1, .28, .055]
        for detune in (.995, 1, 1.004):
            slow = np.sin(TAU * rng.uniform(3.7, 5.3) * t + rng.uniform(0, TAU))
            p = phase * detune + .21 * slow + rng.uniform(0, TAU)
            tone += sum(a * np.sin(p * i) for i, a in enumerate(timbre, 1)) * .49
    elif voice == 'pulse':
        attack = .009
        tone = np.sin(phase + np.exp(-11 * t) * np.sin(2 * phase)) * np.exp(-5.3 * t)
    else:
        raise ValueError(voice)
    end = np.minimum(1, (length + release - t) / release)
    return tone * np.minimum(1, t / attack) * end**2


def drum(name, rng):
    t = np.arange(round(RATE * (1.3 if name in ('ride', 'steam', 'bells') else .57))) / RATE
    def noise(lo, hi):
        return texture(t, rng, lo, hi)
    def ring(hz, fall):
        return np.sin(TAU * hz * t) * np.exp(-fall * t)
    if name in ('kick', 'tom', 'tabla'):
        hz = {'kick': 55, 'tom': 91, 'tabla': 154}[name]
        tone = np.sin(TAU * (hz * t - 2.4 * np.exp(-72 * t))) * np.exp(-11 * t)
        tone += .36 * ring(hz * 1.92, 21) + .15 * noise(1100, 2400) * np.exp(-135 * t)
    elif name in ('clap', 'snare'):
        tone = .43 * noise(900, 6400) * np.exp(-18 * t)
        tone += .31 * noise(350, 2400) * np.exp(-40 * t)
        if name == 'clap':
            tone += np.roll(tone, 503) * .6 + np.roll(tone, 915) * .39
        else:
            tone += .65 * ring(195, 26) + .35 * ring(343, 31)
    elif name in ('hat', 'ride', 'shaker', 'steam'):
        fall = {'hat': 43, 'ride': 4, 'shaker': 28, 'steam': 3.7}[name]
        tone = noise(6150 if name != 'steam' else 1250, 12200) * np.exp(-fall * t)
        if name in ('shaker', 'steam'):
            tone *= np.minimum(1, t * (53 if name == 'shaker' else 5))
    elif name == 'bells':
        tone = sum(ring(hz, 7) for hz in (2286, 2921, 3664, 4119, 5019, 6990)) * .28
        tone += np.roll(tone, 1460) * .59
    elif name in ('rail', 'wood', 'tick'):
        hz = {'rail': 1175, 'wood': 720, 'tick': 1670}[name]
        tone = ring(hz, 51) + .57 * ring(hz * 1.59, 72) + .34 * noise(2910, 6800) * np.exp(-92 * t)
    else:
        raise ValueError(name)
    return tone * np.minimum(1, t * 840) * np.minimum(1, (t[-1] - t) * 15)


class Mix:
    def __init__(self, stage, bpm, meter, swing):
        self.rng = np.random.default_rng(7231 + stage)
        self.beat = RATE * 30 / bpm
        self.swing = swing
        self.bus = np.zeros((round(16 * meter * self.beat), 2))
        self.send = np.zeros_like(self.bus)
        self.echo = np.zeros_like(self.bus)

    def tick(self, eighth):
        return round(self.beat * (eighth + self.swing * (1 - abs(eighth % 2 - 1))))

    def place(self, start, signal, gain, pan, wet, echo):
        # Fold note releases back into the opening instead of cutting the tail.
        first = (self.tick(start) + round(RATE * self.rng.uniform(.004, .011))) % len(self.bus)
        gain *= self.rng.uniform(.94, 1.04)
        audio = signal[:, None] * np.sqrt([1-pan, 1+pan]) * gain
        for offset, part in ((first, audio[:len(self.bus)-first]), (0, audio[len(self.bus)-first:])):
            if len(part):
                self.bus[offset:offset+len(part)] += part
                self.send[offset:offset+len(part)] += wet * part
                if echo:
                    self.echo[offset:offset+len(part)] += echo * part

    def note(self, voice, start, n, dur, gain, pan=0, echo=0):
        duration = (self.tick(start + dur) - self.tick(start)) / RATE
        audio = synth(voice, n, duration, self.rng)
        wet = {'bass': .045, 'strings': .30, 'chime': .35, 'choir': .4}.get(voice, .2)
        self.place(start, audio, gain, pan, wet, echo)

    def hit(self, name, start, gain, pan=0):
        self.place(start, drum(name, self.rng), gain, pan, .045 if name == 'kick' else .165, 0)

    def line(self, voice, start, notes, gain, pan, echo=0):
        offset = 0
        for token in notes.split():
            name, _, count = token.partition(':')
            length = float(count or 1)
            if name != '-':
                accent = 1 if offset % 2 == 0 else .91
                self.note(voice, start + offset, pitch(name), length * .91, gain * accent, pan, echo)
            offset += length
        return offset

    def master(self):
        # Crossed delay and diffuse early reflections use circular convolution.
        # The reverb at the first downbeat is already in its steady state.
        for i in (1, 2):
            self.bus += np.roll(self.echo[:, ::-1], round(i*3*self.beat), axis=0) * .37**(i-1)
        t = np.arange(RATE * 3 // 2) / RATE
        for channel in (0, 1):
            ir = texture(t, self.rng, 280, 6100) * np.exp(-5*t) * np.minimum(1, t*20)
            ir[t < .027] = 0
            ir /= np.linalg.norm(ir)
            returns = oaconvolve(self.send[:, channel], ir)
            self.bus[:, channel] += returns[:len(self.bus)]
            self.bus[:len(ir)-1, channel] += returns[len(self.bus):]
        master = sosfilt(butter(2, 39, 'high', fs=RATE, output='sos'), self.bus, axis=0)
        master = np.tanh(master * .27 / np.std(master)) * .83
        ramp = .5 - .5 * np.cos(np.linspace(0, np.pi, 80))
        master[:80] *= ramp[:, None]
        master[-80:] *= ramp[::-1, None]
        return master


def arrange(stage):
    title, bpm, meter, swing, changes, melody, answers = SCORES[stage]
    mix = Mix(stage, bpm, meter, swing)
    chords = [[pitch(n) for n in CHORDS[k].split()] for k in changes.split()]
    phrases = melody.split('|')
    assert len(chords) == len(phrases) == 16
    for bar, (notes, parts) in enumerate(zip(phrases, chords)):
        start = bar * meter
        root, *chord = parts
        # Contrast the two halves and thin the accompaniment at each turnaround.
        gain = .9 if bar % 8 == 7 else 1.06 if 8 <= bar < 14 else 1
        def note(v, t, n, dur, amp, pan=0):
            mix.note(v, start+t, n, dur, amp*gain, pan)
        def drums(v, times, amp, pan=0):
            for t in times:
                mix.hit(v, start+t, amp*gain*(1 if t % 2 == 0 else .78), pan)
        def pad(v, amt):
            for i, n in enumerate(chord):
                note(v, 0, n, meter-.25, amt, [.55, -.52, .33, -.38][i])
        def strum(v, times, amp, duration):
            for t in times:
                for i, n in enumerate(chord[:3]):
                    note(v, t+i*.04, n, duration, amp, -.48+i*.16)
        def arp(v, steps, amp, pan):
            stride = meter / len(steps)
            for i, part in enumerate(steps):
                if part >= 0:
                    note(v, i*stride, chord[part % 4]+12*(part//4), .83*stride, amp, pan)
        lead = [
            ('flute', 'marimba'), ('reed', 'muted'), ('flute', 'horn'),
            ('pipe', 'oud'), ('piano', 'flute')
        ][stage - 1][int(8 <= bar < 12)]
        assert mix.line(lead, start, notes, .42 if lead in MODES else .31, .05,
                        [.10, 0, .18, .13, .17][stage-1]) == meter
        if bar in (0, 8):
            drums('ride', [0], .064, -.57)

        if stage == 1:
            note('bass', 0, root, 2.7, .34)
            note('bass', 4, root+7, 1.65, .27)
            note('bass', 6.5, root+12, 1.2, .21)
            strum('pizz', [1, 3, 5, 7] if bar%4 != 3 else [1, 3], .145, .64)
            arp('marimba', [0, -1, 2, 3, -1, 1, 0, -1], .14, .42)
            if 4 <= bar < 15:
                pad('strings', .046)
            if bar % 4 == 0:
                note('chime', 0, chord[2]+12, 1.5, .102, -.37)
            drums('kick', [0, 4, 5.5], .39)
            drums('clap', [2, 6], .18)
            drums('shaker', range(8), .068, .44)
            if bar % 4 == 3:
                drums('wood', [5, 6.5, 7], .15, -.49)
        elif stage == 2:
            # A swing train, running over the joins in the rails.
            third = 3 if changes.split()[bar] in ('Dm7', 'Em7', 'Fm6', 'Am7') else 4
            for i, n in enumerate([root, root+third, root+7, chords[(bar+1)%16][0]-1]):
                note('bass', i*2, n if n<53 else n-12, 1.83, .32)
            strum('piano', [1, 4, 7] if bar%2 else [0, 3, 6], .118, .78)
            strum('pizz', [2, 6], .115, .46)
            drums('kick', [0, 4], .34)
            drums('snare', [2, 6], .19)
            drums('hat', [0, 2, 3, 4, 6, 7], .073, .38)
            drums('rail', [1, 1.5, 5, 5.5], .088, -.32)
            if bar%4 == 3:
                drums('steam', [5], .067, .35)
                note('chime', 6, chord[0]+12, 1, .148, -.58)
        elif stage == 3:
            pad('strings', .098)
            note('bass', 0, root, 2.6, .36)
            note('bass', 3, root+7, 2.1, .27)
            arp('harp', [0, 1, 2, 3, 2, 1] if bar%2 == 0 else [0, 2, 3, 5, 3, 2], .204, -.4)
            if not bar%2:
                note('chime', 0, chord[1], 4, .172, .37)
            drums('tom', [0, 3], .36)
            drums('kick', [0, 5] if bar%2 else [0], .32)
            drums('shaker', [1, 2, 4, 5], .047, -.3)
            if bar >= 4:
                drums('snare', [3], .143)
                drums('wood', [2.5, 5.5], .087, .55)
        elif stage == 4:
            if bar < 8 or bar >= 12:
                arp('oud', [0, 2, 1, 3, 0, 2, 1, 0], .153, -.39)
            for t, n in zip((0, 3, 6), (root, root+7, root+12)):
                note('bass', t, n, 1.8, .34)
            strum('pizz', [0, 3, 6], .172, 1)
            if 4 <= bar < 15:
                pad('strings', .061)
            drums('kick', [0, 3, 6], .38)
            drums('tabla', [0, 2.5, 3, 4, 5, 6, 7.5], .178, .21)
            drums('shaker', range(8), .063, .54)
            drums('tick', [1, 5], .095, -.6)
            if bar%4 == 3:
                drums('snare', [6, 6.5, 7, 7.5], .15)
                drums('rail', [0, 3], .12, .39)
        else:
            pad('choir', .085)
            for t in [0, 3, 4.5, 6]:
                note('bass', t, root-12 if root>43 else root, 1.45, .294)
            arp('pulse', [0, 2, 1, 3, 2, 3, 1, 2], .18, -.46)
            arp('harp', [-1, 2, -1, 3, -1, 5, -1, 3], .114, .49)
            drums('kick', [0, 3, 6] if bar%2 else [0, 5, 6], .432)
            drums('snare', [4], .241)
            drums('hat', [1, 3, 5, 7], .066, -.43)
            drums('bells', [0, 3, 6] if not bar%2 else [0, 6], .057, .42)
            if bar >= 8:
                drums('shaker', range(8), .048, .29)
    for bar, t, v, notes in answers:
        mix.line(v, bar*meter+t, notes, .215 if v in MODES else .163, .41, .132)
    return title, mix.master()


def meta(path, importer):
    identity = uuid5(NAMESPACE_URL, 'mxd/assets/resources/audio/' + path.name)
    info = dict(ver='1.2.0' if importer == 'directory' else '1.0.0', importer=importer,
                imported=True, uuid=str(identity), files=['.mp3', '.json'] if path.suffix else [],
                subMetas={}, userData={})
    Path(str(path)+'.meta').write_text(json.dumps(info, indent=2)+'\n')


def write(stage):
    title, samples = arrange(stage)
    path = OUTPUT / f'stage-{stage:02d}.mp3'
    encode_loop(path, title, samples)


def encode_loop(path, title, samples, bitrate='128k'):
    # Two-pass loudness matching with one static gain, no time stretching.
    stream = ['ffmpeg', '-hide_banner', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-']
    raw = samples.astype('<f4').tobytes()
    meter = subprocess.run(stream+['-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
                           input=raw, capture_output=True, check=True)
    levels = json.loads(re.search(rb'{[^{}]+}', meter.stderr).group())
    gain = min(-17 - float(levels['input_i']), -2.5 - float(levels['input_tp']))
    subprocess.run(stream+['-loglevel', 'error', '-af', f'volume={gain}dB', '-c:a', 'libmp3lame',
                           '-b:a', bitrate, '-write_xing', '1', '-metadata', 'title='+title, path],
                   input=raw, check=True)
    meta(path, 'audio-clip')
    print(path.name, title, len(samples)/RATE, 's', f'{float(levels["input_i"])+gain:.1f} LUFS',
          f'{path.stat().st_size/1024:.1f} KiB', flush=True)


if __name__ == '__main__':
    OUTPUT.mkdir(parents=True, exist_ok=True)
    meta(OUTPUT, 'directory')
    for index in map(int, sys.argv[1:] or SCORES):
        write(index)
