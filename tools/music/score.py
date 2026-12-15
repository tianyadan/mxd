"""Original themes for the first five dungeons.

Pitches use scientific pitch notation. Durations follow a colon and count
eighth notes. '-' is a rest. Chords are bass / four parts, ordered for
the individual ostinati rather than close harmony keyboard fingerings.
"""

CHORDS = {
    'D':   'D2 A3 D4 F#4 A4', 'G6':  'G2 B3 D4 E4 G4',
    'Bm7': 'B2 A3 D4 F#4 B4', 'A':   'A2 A3 C#4 E4 A4',
    'G':   'G2 B3 D4 G4 B4',  'D/F#':'F#2 A3 D4 F#4 A4',
    'Em7': 'E2 B3 D4 E4 G4',  'A7':  'A2 G3 C#4 E4 A4',
    'A/C#':'C#3 A3 C#4 E4 A4','F#m': 'F#2 A3 C#4 F#4 A4',
    'C6':  'C2 A3 C4 E4 G4',  'Dm7': 'D2 A3 C4 F4 A4',
    'G7':  'G2 B3 D4 F4 G4',  'F6':  'F2 A3 C4 D4 F4',
    'Fm6': 'F2 Ab3 C4 D4 F4', 'E7':  'E2 B3 D4 E4 G#4',
    'Am7': 'A2 G3 C4 E4 A4',  'D7':  'D2 A3 C4 F#4 A4',
    'Em':  'E2 G3 B3 E4 G4',  'C':   'C3 G3 C4 E4 G4',
    'Am':  'A2 A3 C4 E4 A4',  'B7':  'B2 A3 B3 D#4 F#4',
    'Bsus':'B2 F#3 B3 E4 F#4','F':   'F2 A3 C4 F4 A4',
    'Dm':  'D2 A3 D4 F4 A4',  'Bb':  'Bb2 Bb3 D4 F4 Bb4',
    'E':   'E2 G#3 B3 E4 G#4','Esus':'E2 A3 B3 E4 A4',
    'Bm':  'B2 F#3 B3 D4 F#4','F#7': 'F#2 A#3 C#4 E4 F#4',
    'F#sus':'F#2 B3 C#4 F#4 B4',
}

# Quarter notes per minute, eighths per bar, swing, changes, two eight-bar
# phrases and their responses (bar, eighth, voice, notes).
SCORES = {
    1: ('晨露跳步', 128, 8, 0,
        'D G6 Bm7 A G D/F# Em7 A7  Bm7 G D A/C# G F#m Em7 A7',
        """
        F#5:2 E5 D5 A4:1.5 B4:0.5 D5 E5 | G5:3 F#5 E5:2 D5:2 |
        B4:1.5 D5:0.5 F#5:2 A5 G5 F#5 E5 | C#5:3 A4 -:3 A4 |
        B4 D5 G5:2 B5:1.5 A5:0.5 G5 B4 | A4 D5 F#5:2 E5 D5 A4:2 |
        G4 B4 E5 F#5 G5:2 F#5 E5 | E5:2 C#5:2 -:2 A4 C#5 |
        D5:1.5 F#5:0.5 B5:3 A5 F#5 D5 | E5 D5 B4:2 G4:2 -:2 |
        F#4 A4 D5 E5 F#5:1.5 A5:0.5 F#5 D5 | E5:3 C#5 A4:2 -:2 |
        B4 D5 G5:2 B5:1.5 A5:0.5 G5 B4 | C#5 F#5 A5:2 G5 F#5 C#5:2 |
        E5:1.5 F#5:0.5 G5 B5 A5:1.5 G5:0.5 F#5 D5 | C#5:2 E5:2 A5:2 -:2
        """, [
            (3, 4, 'marimba', 'A4 C#5 E5 A5'), (7, 4, 'chime', 'A5 G5 E5:2'),
            (9, 5, 'marimba', 'B4 D5 G5'), (11, 5, 'marimba', 'C#5 E5 A5'),
            (15, 5, 'chime', 'A5 E5 C#5'),
        ]),
    2: ('菌伞特快', 140, 8, 1/3,
        'C6 A7 Dm7 G7 Em7 A7 Dm7 G7  F6 Fm6 C6 E7 Am7 D7 Dm7 G7',
        """
        - G4 E5 D5 C5:2 - E5 | C#5 E5 A4:2 -:2 G4 A4 |
        F5:2 D5 A4 C5 D5 - F5 | B4:3 G4 -:2 G4 A4 |
        B4:2 G5 F#5 E5 B4 D5 E5 | G5:2 E5 C#5 A4:2 -:2 |
        F4 A4 C5 D5 F5:2 E5 D5 | B4:2 - G4 D5:2 -:2 |
        A4 C5 F5 A5 G5 F5 D5:2 | Ab4 C5 F5 Ab5 G5 F5 D5:2 |
        E5:2 G5 A5 C6:2 G5 E5 | G#5:2 E5 D5 B4:2 - E5 |
        C5 A4 - C5 E5:2 A5:2 | F#5:3 E5 D5:2 C5 A4 |
        F4 A4 C5 D5 F5:2 E5 C5 | D5:2 B4:2 -:2 G4 B4
        """, [
            (1, 4, 'muted', 'E4 G4 A4 C#5'), (3, 4, 'muted', 'D4 G4 B4 D5'),
            (5, 6, 'muted', 'C#5 E5'), (7, 5, 'marimba', 'D5 B4 G4'),
            (11, 5, 'reed', 'B4 D5 E5'), (15, 4, 'muted', 'B4 D5 F5 G5'),
        ]),
    3: ('暮钟与哨鸟', 120, 6, 0,
        'Em C Am B7 Em G D B7  C G D Em C Am Bsus B7',
        """
        B4:2 E5 G5:2 F#5 | E5:3 - G4 B4 |
        C5 E5 A5 G5 E5 C5 | B4:2 D#5 F#5:3 |
        G5:2 F#5 E5:2 B4 | D5:2 B4 G4:3 |
        A4 D5 E5 F#5:2 A5 | F#5:2 D#5 B4:2 - |
        C5:2 B4 G4 E4 G4 | B4:3 - D5 G5 |
        A5:2 G5 F#5 A5 D5 | E5:4 B4 G4 |
        G5:3 E5 D5 C5 | A4 C5 E5 A5:2 G5 |
        F#5:2 E5 B4 E5 F#5 | D#5:3 - B4 F#4
        """, [
            (1, 2, 'bird', 'G5 E5 C5'), (3, 3, 'chime', 'B5:2 F#5'),
            (5, 3, 'bird', 'G5 D5 B4'), (7, 2, 'chime', 'F#5 D#5 B4'),
            (9, 2, 'bird', 'G5 D5'), (12, 0, 'horn', 'E4:2 G4 E4:3'),
            (14, 0, 'horn', 'B3:3 E4:3'), (15, 3, 'chime', 'F#5 D#5 B4'),
        ]),
    4: ('逆时沙漏', 150, 8, 0,
        'Am E7 F E Am Dm Bb E7  Dm Am Bb E F Dm Esus E7',
        """
        A4:1.5 B4:0.5 C5 E5:2 D5 C5 B4 | G#4:2 B4 E5:1.5 F5:0.5 E5 B4 G#4 |
        A4 C5 F5 A5:2 G5 F5 E5 | G#5:2 E5 B4:2 - E4 G#4 |
        A4 B4 C5 E5:1.5 D5:0.5 C5:0.5 D5:0.5 E5 A5 | F5:3 D5 A4:2 C5 D5 |
        F5:2 Bb5 A5:2 F5 D5 Bb4 | B4:2 G#4 E4:2 -:3 |
        D5 E5 F5 A5:2 G5 F5 D5 | C5:2 B4 A4:1.5 C5:0.5 E5 A5 E5 |
        D5 F5 Bb5 A5:2 F5 D5 C5 | B4:1.5 C5:0.5 B4 G#4:2 E4:2 - |
        F4 A4 C5 F5:1.5 E5:0.5 D5 C5 A4 | D5:2 E5 F5 D5 A5:2 F5 |
        E5:2 A5 B5:2 A5 E5 D5 | B4 G#4 B4 E5:2 D5 B4 G#4
        """, [
            (3, 4, 'oud', 'E4 G#4 B4 E5'), (5, 3, 'oud', 'D4 F4 A4'),
            (7, 4, 'oud', 'E5:0.5 F5:0.5 E5 B4 G#4'), (9, 0, 'pipe', 'A4:3 C5:2'),
            (11, 5, 'pipe', 'G#4 B4 E5'), (13, 0, 'oud', 'A4 F4 D4'),
            (15, 3, 'oud', 'E4 B4 G#4 E4 B3'),
        ]),
    5: ('雪灯星轨', 120, 8, 0,
        'Bm G D A Em Bm G F#7  Bm A G D Em G F#sus F#7',
        """
        D5:3 F#5 B5:2 A5 F#5 | G5:4 - D5 B4 A4 |
        F#4:2 A4 D5 E5 F#5 A5:2 | E5:4 C#5:2 -:2 |
        G4 B4 D5 E5 G5:3 F#5 | F#5:3 D5 B4:2 A4 F#4 |
        B4:2 D5 E5 G5:1.5 F#5:0.5 E5 D5 | C#5:3 A#4 F#4:2 -:2 |
        B4 D5 F#5 A5 B5:3 F#5 | E5:2 C#5 A4 E5:2 A5:2 |
        G5:2 D5 B4 G4:2 A4 B4 | A4:2 D5 E5 F#5:4 |
        G5:3 B5 A5 G5 E5 B4 | D5 B4 G4:2 D5:2 - E5 |
        F#5:3 C#5 B4:2 C#5 F#5 | E5 C#5 A#4:2 F#4:2 -:2
        """, [
            (1, 3, 'chime', 'B5 G5 D5 B4'), (3, 3, 'chime', 'A5 E5 C#5 A4 C#5'),
            (5, 0, 'flute', 'D5:3 B4 F#4:2'), (7, 4, 'chime', 'F#5 E5 C#5 A#4'),
            (11, 4, 'chime', 'D6 A5 F#5 D5'), (13, 4, 'chime', 'G5 D5 B4 G4'),
            (15, 4, 'chime', 'F#5 C#5 A#4 F#4'),
        ]),
}
