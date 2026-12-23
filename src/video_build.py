"""Builds the walkthrough video from the screens of the live site (src/video_shots.mjs), our drawings and the lines below.
    python src/video_build.py voice     says every line with a Windows voice and measures it (the scenes take their length from this)
    python src/video_build.py text      video/voice/text.txt: all lines as paragraphs, to be read in one go by a person or a service
    python src/video_build.py split F   cuts such a recording F (mp3, wav, m4a) into the lines at its longest pauses
    python src/video_build.py stills    one picture per line, to look at
    python src/video_build.py video     video/pass-the-bowl-draft.mp4 and .srt
    python src/video_build.py cover     screens/0-cover.jpg and video/youtube/thumbnail.jpg
FFMPEG names the ffmpeg to use. The narrator in the finished video is an ElevenLabs voice, one recording cut with "split"; "voice" overwrites those lines.
The drawings of the scenes are read from images/, which is not in the public repository because of its size."""
import json, os, subprocess, sys, wave
from functools import lru_cache
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent; OUT = ROOT / 'video'; SHOTS = OUT / 'shots'; VOICE = OUT / 'voice'
FFMPEG = os.environ.get('FFMPEG', 'ffmpeg'); FPS, W, H, STAGE = 25, 1920, 1080, 950   # the band under STAGE is for the captions
BLUE, DEEP, INK, MUT, LINE, SKY, RED, GREY = '#1c43b0', '#12307f', '#14203f', '#51608a', '#cfd9f2', '#dfe9ff', '#c4301f', '#93a5d6'

# scene: [(what the voice says, what the caption shows if it differs)]
LINES = [
 ('bruno', [('This is Bruno. His vaccination costs 120 ringgit, and the shelter is 60 short.', 'This is Bruno. His vaccination costs RM 120, and the shelter is RM 60 short.'),
            ('It only has time to send two hundred messages.', 'It only has time to send 200 messages.')]),
 ('pitch', [('Which past donors should it write to?', None), ("Pass the Bowl picks them from the shelter's own records, and writes a message for each.", None)]),
 ('money', [('It is natural to start with the most recent donors.', None),
            ('In a replay of real mailings, the two hundred people we pick gave a quarter more at one organisation, and nearly twice as much at another.',
             'In a replay of real mailings, the 200 people we pick gave a quarter more at one organisation, and nearly twice as much at another.')]),
 ('fund',  [("Let's see it on the live site.", None), ('The shelter lists the animals that need help,', None), ('and gets one link for all its donors.', None)]),
 ('table', [('Next, it adds its own table of past gifts. These donors are fictional.', None), ('The table never leaves this computer.', None)]),
 ('list',  [('Seconds later, there are two hundred people to write to,', 'Seconds later, there are 200 people to write to,'), ('each with a message ready to send,', None),
            ('and the reason they were chosen.', None), ('Here, the estimated chance of a gift is 1.7 times the average.', None)]),
 ('donor', [('Nurul once helped a cat called Mimi. Today a message brings the news: Mimi is well again.', None),
            ('Who should get the bowl next? Nurul picks Bruno.', None)]),
 ('gift',  [('A pet shop doubles the gift, up to a limit it set itself.', None), ("Thirty becomes sixty, and Bruno's bill is covered.", 'RM 30 becomes RM 60, and Bruno’s bill is covered.'), ('The shelter sees it within seconds.', None),
            ('In a randomised experiment, offers to match a gift raised the share who gave from 1.8 to 2.2 percent.', 'In a randomised experiment, offers to match a gift raised the share who gave from 1.8% to 2.2%.'),
            ('For one-to-one matching alone, that is not proven yet.', None)]),
 ('model', [('The model is small on purpose. It reads only past gifts: how recent, how often, how much.', None),
            ('One part estimates the chance of a new gift, another the amount.', None), ('We multiply the two, move up people who once gave a lot, and sort.', None)]),
 ('test',  [('We wrote the test rules in advance. Our first model won at one organisation and lost at the other, so we rebuilt it.', None),
            ('The new list clearly beats writing to the most recent donors.', None),
            ('Against the simplest rule, largest gift first, it is a tie. That fell short of our target.', None)]),
 ('pilot', [('Both organisations were American. In Malaysia we would start with a randomised trial:', None),
            ('our list, the simple rule, and no message at all.', None)]),
 ('cost',  [('The model runs in the browser, so there is no model server to pay for.', None),
            ('With email, running costs are about 31 ringgit a month.', 'With email, running costs are about RM 31 a month.'), ('Our simulation projects about 470 ringgit in gifts.', 'Our simulation projects about RM 470 in gifts.')]),
 ('petfinder', [('PetFinder.my could run these pages on its own donor records.', None),
            ('And it has good news to share: 72 percent of the animals in its data found a home within 90 days.', 'And it has good news to share: 72% of the animals in its data found a home within 90 days.')]),
 ('end',   [('When Bruno finds a home, Nurul gets the good news,', None), ('and a chance to help the next animal.', None), ('Pass the Bowl.', None)])]
SAY = [(s, v, (c or v).replace("'", '’')) for s, ls in LINES for v, c in ls]
GAP, REST = .5, 1.1      # silence after a line and after a scene

# ---------- time ----------
def seconds(i):
    with wave.open(str(VOICE / f'{i:02d}.wav')) as w: return w.getnframes() / w.getframerate()
def plan():
    t, rows, scenes = .5, [], {}
    for i, (s, _, c) in enumerate(SAY):
        d = seconds(i); last = i + 1 == len(SAY) or SAY[i + 1][0] != s
        rows.append((i, s, t, t + d, c)); scenes.setdefault(s, [t, 0, []])[2].append(t); t += d + (REST if last else GAP)
        if last: scenes[s][1] = t
    scenes['bruno'][0] = 0; t += 3.6; scenes['end'][1] = t
    return rows, scenes, t
def make_voice():
    VOICE.mkdir(parents=True, exist_ok=True); (VOICE / 'lines.json').write_text(json.dumps([v for _, v, _ in SAY]), encoding='utf-8')
    ps = r'''Add-Type -AssemblyName System.Speech; $v = New-Object System.Speech.Synthesis.SpeechSynthesizer; $v.SelectVoice('Microsoft Zira Desktop'); $v.Rate = 0
$f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(44100, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono); $i = 0
foreach ($line in (Get-Content -Raw -Encoding utf8 (Join-Path $env:VOICE 'lines.json') | ConvertFrom-Json)) { $v.SetOutputToWaveFile((Join-Path $env:VOICE ('{0:d2}.wav' -f $i)), $f); $v.Speak($line); $i++ }; $v.Dispose()'''
    subprocess.run(['pwsh', '-NoProfile', '-Command', ps], check=True, env={**os.environ, 'VOICE': str(VOICE)})
    for i in range(len(SAY)):                                                  # cut the silence the voice leaves at both ends
        with wave.open(str(VOICE / f'{i:02d}.wav')) as w: r, a = w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), '<i2')
        loud = np.flatnonzero(np.abs(a.astype(int)) > 250); a = a[max(0, loud[0] - r // 25):loud[-1] + r // 12]
        with wave.open(str(VOICE / f'{i:02d}.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(r); w.writeframes(a.tobytes())

def one_text(): VOICE.mkdir(parents=True, exist_ok=True); t = '\n\n'.join(v for _, v, _ in SAY); (VOICE / 'text.txt').write_text(t, encoding='utf-8'); print(len(SAY), 'lines,', len(t), 'characters')
def split(path):
    r = 44100; a = np.frombuffer(subprocess.run([FFMPEG, '-hide_banner', '-loglevel', 'error', '-i', path, '-ac', '1', '-ar', str(r), '-f', 's16le', '-'], check=True, capture_output=True).stdout, '<i2')
    step = r // 100; n = len(a) // step; level = np.abs(a[:n * step].astype(float)).reshape(n, step).mean(1); loud = np.flatnonzero(level > max(60, level.max() * .02))   # every 10 ms: is anyone speaking?
    gaps = [(c, b) for c, b in zip(loud, loud[1:]) if b - c > 12]; n = len(SAY); chars = np.array([len(v) for _, v, _ in SAY], float); rate = (loud[-1] - loud[0] - sum(sorted((b - c for c, b in gaps), reverse=True)[:n - 1])) / chars.sum()
    if len(gaps) < n - 1: raise SystemExit(f'only {len(gaps)} pauses found, {n - 1} needed')
    begin, end = [loud[0]] + [b for _, b in gaps], [c for c, _ in gaps] + [loud[-1]]; m = len(begin); best = np.full((n + 1, m + 1), np.inf); best[0, 0] = 0; back = np.zeros((n + 1, m + 1), int)
    for i in range(n):                                                         # line i is the pieces a..b-1: its length should fit its letters, and the pause after it should be long
        for a_ in range(i, m):
            if best[i, a_] < np.inf:
                for b_ in range(a_ + 1, m + 1):
                    want = chars[i] * rate; cost = best[i, a_] + ((end[b_ - 1] - begin[a_] - want) / (12 + .16 * want)) ** 2 - (min(gaps[b_ - 1][1] - gaps[b_ - 1][0], 120) / 25 if b_ < m else 0)
                    if cost < best[i + 1, b_]: best[i + 1, b_] = cost; back[i + 1, b_] = a_
    at = [m]
    for i in range(n, 0, -1): at.append(int(back[i, at[-1]]))
    at = at[::-1]; starts = [begin[a_] for a_ in at[:-1]]; ends = [end[b_ - 1] for b_ in at[1:]]; pace = []; used = {b_ - 1 for b_ in at[1:-1]}; size = lambda g: (gaps[g][1] - gaps[g][0]) / 100
    for i, (b, e) in enumerate(zip(starts, ends)):
        x = a[max(0, b * step - r // 25):e * step + r // 10]; pace.append(len(SAY[i][1]) / (len(x) / r))
        with wave.open(str(VOICE / f'{i:02d}.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(r); w.writeframes(x.tobytes())
    print(f'{path}: shortest pause between lines {min(map(size, used)):.2f} s, longest pause inside a line {max([size(g) for g in range(len(gaps)) if g not in used] or [0]):.2f} s, all lines {sum(e - b for b, e in zip(starts, ends)) / 100:.1f} s'); (VOICE / 'cuts.json').write_text(json.dumps([[float(b) / 100, float(e) / 100] for b, e in zip(starts, ends)])); mid = float(np.median(pace))
    for i, v in enumerate(pace):
        if not .55 < v / mid < 1.7: print(f'check line {i:02d}, {v:.0f} letters a second against the usual {mid:.0f}: {SAY[i][1]}')

# ---------- drawing ----------
@lru_cache(None)
def font(size, kind='text'): return ImageFont.truetype({'text': 'segoeui.ttf', 'bold': 'seguisb.ttf', 'head': 'impact.ttf'}[kind], size)
def wrap(text, f, width):
    lines = ['']
    for w in text.split(' '):
        if f.getlength((lines[-1] + ' ' + w).strip()) > width and lines[-1]: lines.append(w)
        else: lines[-1] = (lines[-1] + ' ' + w).strip()
    return lines
def write(d, xy, text, size, color=INK, kind='text', width=9999, anchor='la', lead=1.3):
    f, (x, y) = font(size, kind), xy
    for line in wrap(text, f, width): d.text((x, y), line, font=f, fill=color, anchor=anchor); y += round(size * lead)
    return y
@lru_cache(None)
def shot(name): return np.asarray(Image.open(SHOTS / f'{name}.jpg').convert('RGB'))
@lru_cache(None)
def phone(name):
    im = Image.open(SHOTS / f'{name}.jpg').convert('RGB'); return np.asarray(im.resize((600, round(im.height * 600 / im.width)), Image.LANCZOS))
@lru_cache(None)
def art(name): return Image.open(ROOT / 'images' / f'{name}.png').convert('RGB')
def cover(name, w, h, zoom=1., cx=.5, cy=.5):                                   # the drawing fills w x h, slowly growing with zoom
    im = art(name); k = max(w / im.width, h / im.height) * zoom; bw, bh = w / k, h / k; x, y = (im.width - bw) * cx, (im.height - bh) * cy
    return im.resize((w, h), Image.BILINEAR, box=(x, y, x + bw, y + bh))
def sheet(color='white'): im = Image.new('RGB', (W, STAGE), color); return im, ImageDraw.Draw(im)
def ease(t, a, b): k = min(1, max(0, (t - a) / max(b - a, 1e-6))); return k * k * (3 - 2 * k)
def mix(a, b, k): return b if k >= 1 else a if k <= 0 else (a * (1 - k) + b * k).astype(np.uint8)
def steps(t, marks, make, fade=.35):                                            # shows make(0), then make(1) from marks[1] on, and so on
    n = max(i for i, m in enumerate(marks) if i == 0 or t >= m); return mix(make(n - 1), make(n), (t - marks[n]) / fade) if n else make(0)

@lru_cache(None)
def pointer():                                                                  # white arrow with a dark edge, drawn large and reduced
    im = Image.new('RGBA', (240, 320)); d = ImageDraw.Draw(im); p = [(20, 12), (20, 232), (74, 184), (108, 262), (146, 246), (112, 170), (184, 166)]
    d.polygon(p, fill='white'); d.line(p + p[:2], fill=INK, width=14, joint='curve'); return np.asarray(im.resize((48, 64), Image.LANCZOS)).astype(float)
def dab(frame, sprite, x, y):
    x, y = round(x), round(y); h, w = sprite.shape[:2]; x0, y0, x1, y1 = max(x, 0), max(y, 0), min(x + w, W), min(y + h, frame.shape[0])
    if x1 <= x0 or y1 <= y0: return
    s = sprite[y0 - y:y1 - y, x0 - x:x1 - x]; a = s[..., 3:] / 255; frame[y0:y1, x0:x1] = (frame[y0:y1, x0:x1] * (1 - a) + s[..., :3] * a).astype(np.uint8)
@lru_cache(64)
def ring(r, a): im = Image.new('RGBA', (2 * r + 8, 2 * r + 8)); ImageDraw.Draw(im).ellipse((4, 4, 2 * r + 4, 2 * r + 4), fill=(255, 106, 92, a // 3), outline=(196, 48, 31, a), width=5); return np.asarray(im).astype(float)
def hand(frame, t, path):                                                       # path: (time, x, y, click?), the arrow rests before each click
    x, y = path[0][1:3]
    for (t0, x0, y0, *_), (t1, x1, y1, *_) in zip(path, path[1:]):
        if t >= t0: k = ease(t, max(t0, t1 - 1.), t1 - .18); x, y = x0 + (x1 - x0) * k, y0 + (y1 - y0) * k
    for (t1, x1, y1, *c) in path:
        if c and c[0] and 0 <= t - t1 < .45: k = (t - t1) / .45; r = int(14 + 40 * k); dab(frame, ring(r, int(255 * (1 - k)) // 16 * 16), x1 - r - 4, y1 - r - 4)
    dab(frame, pointer(), x - 4, y - 2); return frame
def screen(name, cam): y = round(cam * 1.5); return shot(name)[y:y + STAGE].copy()  # one screen pixel is one video pixel; cam 0..166 moves down the page

# ---------- scenes: f(t, marks, end) -> STAGE x W x 3 ----------
def bars(d, x, y, width, rows, top, size=34, h=58, step=78, names=330):
    for name, v, text, color in rows:
        write(d, (x, y + h / 2), name, size, INK, 'bold' if color == BLUE else 'text', anchor='lm'); w = round(width * v / top)
        d.rounded_rectangle((x + names, y, x + names + w, y + h), 6, fill=color); d.rectangle((x + names, y, x + names + 8, y + h), fill=color)
        write(d, (x + names + w + 16, y + h / 2), text, size + 4, INK, 'bold', anchor='lm'); y += step
    return y
@lru_cache(None)
def bruno_card(n):
    im, d = sheet(BLUE); im.paste(cover('bruno', 950, 950), (0, 0)); x = 1040
    write(d, (x, 150), 'Bruno', 120, 'white', 'head'); write(d, (x, 320), 'Vaccination, RM 120', 46, 'white', 'bold')
    d.rounded_rectangle((x, 400, x + 760, 460), 12, fill='#4d6cc8'); d.rounded_rectangle((x, 400, x + 380, 460), 12, fill='white')
    write(d, (x, 480), 'RM 60 raised', 34, 'white'); write(d, (x + 760, 480), 'RM 60 short', 34, 'white', 'bold', anchor='ra')
    if n: write(d, (x, 620), '200 messages', 84, 'white', 'head'); write(d, (x, 730), 'is all the shelter has time to send', 38, '#dbe5ff')
    write(d, (x, 880), 'Example animals and people. Simulated payments. AI drawings and voice.', 23, '#dbe5ff'); return np.asarray(im)
def bruno(t, m, e): return steps(t, m, bruno_card)
@lru_cache(None)
def pitch_text():
    im = Image.new('RGBA', (W, STAGE)); d = ImageDraw.Draw(im); write(d, (80, 110), 'Pass the Bowl', 92, 'white', 'head'); y = write(d, (84, 250), 'picks which past donors to write to', 42, 'white', 'bold', width=480)
    write(d, (84, y + 26), 'and writes a message for each', 42, 'white', width=440); return np.asarray(im)[:, :700].astype(float)
def pitch(t, m, e):
    f = np.array(cover('cover', W, STAGE, 1 + .006 * (t - m[0]), 1, .55)); k = ease(t, m[1] - .1, m[1] + .4)
    if k > 0: x = pitch_text().copy(); x[..., 3] *= k; dab(f, x, 0, 0)
    return f
@lru_cache(None)
def money_card(n):
    im, d = sheet(); write(d, (120, 70), 'Gifts from the 200 people chosen', 76, INK, 'head'); write(d, (120, 172), 'Replay of real mailings at two US organisations', 34, MUT); y = 270
    for name, ours, last in (('Organisation 1', 237, 186), ('Organisation 2', 550, 286)):
        write(d, (120, y), name, 34, DEEP, 'bold'); rows = [('Most recent first', last, f'${last}', GREY)]
        if n: rows = [('Our list', ours, f'${ours}', BLUE)] + rows; write(d, (1800, y + 58 + 29), f'+{100 * ours / last - 100:.0f}%', 72, BLUE, 'bold', anchor='rm')
        else: write(d, (120, y + 58 + 29), 'Our list', 34, GREY, anchor='lm'); y += 78
        y = bars(d, 120, y + 58, 1020, rows, 550) + 44
    write(d, (120, 872), 'Average of 4,000 replays at each organisation: 1,000 past donors, 200 messages.', 27, MUT); return np.asarray(im)
def money(t, m, e): return steps(t, [m[0], m[1] + 1.6], money_card, .45)
def fund(t, m, e):
    c = CLICKS['fund-1']; hit = m[2] - .1; cam = 160 * ease(t, m[1] + .1, m[1] + 1.6)
    a = lambda: hand(screen('fund-1', cam), t, [(m[0], 900, 420), (hit, c[0] * 1.5, (c[1] - cam) * 1.5, 1)])
    return a() if t < hit + .12 else mix(a(), screen('fund-2', 0), (t - hit - .12) / .25)
def table(t, m, e):
    c, d = CLICKS['table-1'], CLICKS['table-2']; one, two = m[0] + 2.9, e - .5; cam = 120 * ease(t, m[1] - .2, m[1] + 1)
    if t < one + .12: return hand(screen('table-1', 0), t, [(m[0], 1300, 760), (one, c[0] * 1.5, c[1] * 1.5, 1)])
    return mix(screen('table-1', 0), hand(screen('table-2', cam), t, [(one, c[0] * 1.5, c[1] * 1.5, 1), (two, d[0] * 1.5, (d[1] - cam) * 1.5, 1)]), (t - one - .12) / .25)
@lru_cache(None)
def letter(name):                                                               # the message panel, large
    x, y, w, h = CLICKS[name]; im = Image.open(SHOTS / f'{name}.jpg').convert('RGB').crop([round(v * 3) for v in (x, y, x + w, y + h)]); out = np.array(im.resize((940, round(940 * h / w)), Image.LANCZOS)); cut = max(0, round(-y * 940 / w) + 3)
    if y < 0: out[:cut] = letter('msg-1')[:cut]                                  # its top was above the edge of the screen; the same lines are in msg-1
    return out
@lru_cache(None)
def reader(n):
    im, d = sheet(); write(d, (110, 110), 'Nurul Yusof', 104, INK, 'head'); write(d, (114, 250), 'one of the 200', 38, MUT); y = 350
    for a, b in (('Gifts so far', '4'), ('Last gift', 'RM 30, 4 months ago'), ('Helped before', 'Mimi')): d.line((114, y, 760, y), fill=LINE, width=3); write(d, (114, y + 20), a, 36, MUT); write(d, (760, y + 20), b, 36, INK, 'bold', anchor='ra'); y += 88
    d.line((114, y, 760, y), fill=LINE, width=3)
    if n: write(d, (114, 670), '1.7 times', 96, BLUE, 'head'); write(d, (118, 800), 'the average chance of a gift, estimated from the example table', 32, MUT, width=640)
    return np.asarray(im)
def people(t, m, e):
    p = CLICKS['list-2']; r0, r1 = m[0] + .9, m[1] - .6; hit = m[1] - .05; path = [(m[0], 1500, 800), (hit, p[0] * 1.5, p[1] * 1.5, 1)]
    if t < r1: return hand(screen(f'list-roll-{round(22 * ease(t, r0, r1)):02d}', 0), t, path)
    if t < hit + .1: return hand(screen('list-2', 0), t, path)
    if t < hit + .3: return hand(screen('list-3', 0), t, path)
    why = m[2] + .8; a, b = letter('msg-1'), letter('msg-2'); low = b.shape[0] + 80 - STAGE; y = low * ease(t, why, why + 1.1)
    def close(panel):
        f = steps(t, [m[0], m[3]], reader).copy(); top = round(40 - y); src = max(0, -top); h = min(panel.shape[0] - src, STAGE - max(top, 0)); f[max(top, 0):max(top, 0) + h, 880:1820] = panel[src:src + h]; return f
    return mix(screen('list-3', 0), mix(close(a), close(b), (t - why) / .3), (t - hit - .3) / .3)
@lru_cache(None)
def model_card(n):
    im, d = sheet(); write(d, (120, 70), 'A small model that reads only past gifts', 72, INK, 'head')
    for i, (a, b) in enumerate([('How recent', '4 months ago'), ('How often', '4 gifts'), ('How much', 'RM 30 last time')]):
        x = 120 + i * 570; d.rounded_rectangle((x, 210, x + 540, 380), 18, fill=SKY); write(d, (x + 34, 232), a, 44, DEEP, 'bold'); write(d, (x + 34, 304), b, 34, MUT)
    if n:
        for x, a, b in [(120, 'Chance of a gift', 'logistic regression'), (1005, 'Amount', 'ridge regression')]:
            d.rounded_rectangle((x, 440, x + 795, 610), 18, fill=BLUE); write(d, (x + 38, 460), a, 46, 'white', 'bold'); write(d, (x + 38, 534), b, 34, '#dbe5ff')
        write(d, (960, 522), '×', 84, INK, 'bold', anchor='mm')
    if n > 1: d.rounded_rectangle((120, 670, 1800, 840), 18, outline=BLUE, width=4); write(d, (158, 690), 'The list for this week', 46, DEEP, 'bold'); write(d, (158, 764), 'highest first, with people who once gave a lot moved up', 34, MUT)
    return np.asarray(im)
def model(t, m, e): return steps(t, m, model_card)
@lru_cache(None)
def test_card(n):
    im, d = sheet()
    if not n:
        write(d, (120, 70), 'How we tested it', 76, INK, 'head')
        for i, (a, b) in enumerate([('Rules first, result later', 'What counts as a win was written down before each run'), ('The first model', 'won at organisation 1, lost at organisation 2'), ('The new list', 'learned from both, checked on donors it had not seen')]):
            y = 230 + i * 210; d.rounded_rectangle((120, y, 1800, y + 180), 18, fill=SKY); write(d, (165, y + 90), str(i + 1), 84, BLUE, 'head', anchor='lm'); write(d, (270, y + 30), a, 46, DEEP, 'bold'); write(d, (270, y + 104), b, 36, MUT)
        return np.asarray(im)
    write(d, (120, 56), 'Tested on 145,412 donors the model had not seen', 66, INK, 'head'); write(d, (120, 150), 'Share of all gift money that the top 20% of each list brings', 34, MUT); y = 236
    for name, v in [('Organisation 1, 96,367 donors', (29.7, 28.5, 23.5)), ('Organisation 2, 49,045 donors', (61.8, 62.8, 32.5))]:
        write(d, (120, y), name, 34, DEEP, 'bold'); bars(d, 120, y + 54, 1050, list(zip(('Our list', 'Largest gift first', 'Most recent first'), v, [f'{x}%' for x in v], (BLUE, GREY, GREY))), 65, 32, 54, 70); y += 300
    if n > 1:
        for y0 in (290, 590): d.line([(1690, y0 + 6), (1712, y0 + 6), (1712, y0 + 118), (1690, y0 + 118)], fill=INK, width=4, joint='curve'); write(d, (1732, y0 + 62), 'a tie', 42, INK, 'bold', anchor='lm')
        write(d, (120, 866), 'Our list minus “largest gift first”: +0.1 points on average, 95% interval −1.2 to +1.4. Our target was a clear win.', 32, INK, 'bold')
    return np.asarray(im)
def test(t, m, e): return steps(t, m, test_card, .45)
@lru_cache(None)
def pilot_card(n):
    im, d = sheet(); write(d, (120, 70), 'Next step: a fair trial in Malaysia', 76, INK, 'head'); 
    if not n:
        for x, a, b in [(120, '145,412', 'American donors in our test'), (975, '0', 'Malaysian donors: we found no public table')]: d.rounded_rectangle((x, 280, x + 825, 700), 18, fill=SKY); write(d, (x + 50, 350), a, 150, BLUE, 'head'); write(d, (x + 50, 570), b, 36, INK)
        return np.asarray(im)
    write(d, (120, 172), 'Past donors are split at random into three groups', 36, MUT)
    for i, (a, b) in enumerate([('Our list', 'gets messages'), ('Largest gift first', 'gets messages'), ('No message', 'shows who gives anyway')]):
        x = 120 + i * 570; mail = i < 2; d.rounded_rectangle((x, 280, x + 540, 700), 18, fill=SKY)
        ex, ey = x + 170, 330; c = BLUE if mail else GREY; d.rounded_rectangle((ex, ey, ex + 200, ey + 140), 12, fill='white', outline=c, width=7); d.line([(ex + 8, ey + 12), (ex + 100, ey + 84), (ex + 192, ey + 12)], fill=c, width=7, joint='curve')
        if not mail: d.line([(ex - 14, ey + 158), (ex + 214, ey - 18)], fill=RED, width=9)
        write(d, (x + 270, 520), a, 46, DEEP, 'bold', anchor='ma'); write(d, (x + 270, 594), b, 34, MUT, anchor='ma')
    if n > 1: write(d, (120, 770), 'Money from the messages = gifts with a message minus gifts without one', 42, INK, 'bold')
    return np.asarray(im)
def pilot(t, m, e): return steps(t, [m[0], m[1] - .6, m[1] + 2.2], pilot_card)
@lru_cache(None)
def beside(name, cx):                                                           # a drawing on the left, room for the phone on the right
    im, d = sheet(SKY); im.paste(cover(name, 1130, STAGE, 1, cx), (0, 0)); d.rounded_rectangle((1210, 32, 1838, 1400), 54, fill=INK); return np.asarray(im)
@lru_cache(None)
def corner(): im = Image.new('L', (600, STAGE - 46)); ImageDraw.Draw(im).rounded_rectangle((0, 0, 599, 1400), 42, fill=255); return np.asarray(im)[..., None] / 255
def handset(back, name, cam):                                                   # the phone runs off the lower edge; cam 0..256 moves down its screen
    f = back.copy(); y = round(cam * 600 / 390); s = phone(name)[y:y + STAGE - 46]; box = f[46:STAGE, 1224:1824]; a = corner(); f[46:STAGE, 1224:1824] = (box * (1 - a) + s * a).astype(np.uint8); return f
def tap(x, y, cam): return 1224 + x * 600 / 390, 46 + (y - cam) * 600 / 390
def donor(t, m, e):
    full = lambda: np.asarray(cover('aisha-phone', W, STAGE, 1 + .012 * (t - m[0]), .5, .35)); half = m[0] + 2.9; p = CLICKS['phone-1']
    if t < half: return full()
    cam = 150 * ease(t, m[1] - .3, m[1] + .8); hit = m[1] + 2.1; f = handset(beside('aisha-phone', .78), 'phone-1', cam)
    if t > m[1]: f = hand(f, t, [(m[1], 1700, 900), (hit, *tap(*p, cam), 1)])
    return mix(full(), f, (t - half) / .4)
def gift(t, m, e):
    p = CLICKS['phone-2']; back = beside('shop-doubles', .3); hit = m[1] + .5; see = m[2] - .15
    if t >= m[3] - .2: return mix(marked(1), steps(t, [m[3], m[4]], claim), (t - m[3] + .2) / .35)
    if t >= see: return mix(handset(back, 'phone-3', 0), marked(ease(t, m[2] + .4, m[2] + .8)), (t - see) / .3)
    if t >= hit + .12: return mix(handset(back, 'phone-2', 235), handset(back, 'phone-3', 0), (t - hit - .12) / .25)
    k = ease(t, m[0] + .1, m[0] + 1.9); f = handset(back, f'phone-roll-{round(12 * k):02d}' if k < 1 else 'phone-2', 150 + 85 * k)
    return hand(f, t, [(hit - 1.6, 1720, 900), (hit, *tap(*p, 235), 1)]) if t > hit - 1.6 else f
@lru_cache(None)
def claim(n):
    im, d = sheet(); write(d, (120, 70), 'Does an offer to match bring more donors?', 72, INK, 'head'); write(d, (120, 172), 'Share of past donors who gave. Randomised experiment, 50,083 people', 34, MUT)
    bars(d, 120, 290, 1050, [('With the offer', 2.2, '2.2%', BLUE), ('Without it', 1.8, '1.8%', GREY)], 2.4, 40, 96, 126); write(d, (120, 570), 'All match sizes together. Karlan and List, 2007.', 32, MUT)
    if n: d.rounded_rectangle((120, 680, 1800, 830), 18, fill=SKY); write(d, (165, 755), 'For 1:1 matching alone, the kind we use, the gain is not proven.', 42, DEEP, 'bold', anchor='lm')
    return np.asarray(im)
def marked(k):                                                                  # the gift that has just arrived, circled
    f = screen('gift-1', 0)
    if k > 0: im = Image.fromarray(f); ImageDraw.Draw(im).rounded_rectangle((1310, 334, 1824, 406), 16, outline='#c4301f', width=6); f = mix(f, np.asarray(im), k)
    return f
@lru_cache(None)
def cost_card(n):
    im, d = sheet(); im.paste(cover('shelter-desk', 900, STAGE, 1, .5), (0, 0)); x, y = 980, 70; write(d, (x, y), 'Costs for one shelter', 68, INK, 'head'); write(d, (x, y + 94), '1,000 past donors, one mailing of 200 emails a month', 32, MUT); y = 230
    for a, b in [('The model, in the browser', 'RM 0')] + ([('Server, shared by all shelters', 'RM 21'), ('Payment fees', 'RM 10')] if n else []): d.line((x, y, 1820, y), fill=LINE, width=3); write(d, (x, y + 20), a, 36); write(d, (1820, y + 20), b, 36, INK, 'bold', anchor='ra'); y += 88
    if n: d.line((x, y, 1820, y), fill=INK, width=4); write(d, (x, y + 18), 'A month', 46, INK, 'bold'); write(d, (1820, y + 18), 'RM 31', 46, INK, 'bold', anchor='ra')
    if n > 1: d.rounded_rectangle((x, 640, 1820, 890), 18, fill=SKY); write(d, (x + 36, 658), 'RM 470', 92, BLUE, 'head'); write(d, (x + 380, 692), 'projected gifts a month', 36, DEEP, 'bold', width=440); write(d, (x + 36, 790), 'A replay of US mailings with a usual gift of RM 30, our assumption. Not Malaysian revenue.', 27, MUT, width=770)
    return np.asarray(im)
def cost(t, m, e): return steps(t, m, cost_card)
@lru_cache(None)
def news_card(n):
    im, d = sheet(SKY)
    for i, name in enumerate(('luna-home', 'toby-home', 'mimi-well')): im.paste(cover(name, 540, 500), (120 + i * 570, 70))
    if n: write(d, (120, 610), '72%', 220, BLUE, 'head'); write(d, (560, 650), 'of 14,993 animals listed on PetFinder.my found a home within 90 days', 48, INK, 'bold', width=1200); write(d, (560, 800), 'Starter data. Each happy ending is news for the people who helped.', 34, MUT)
    else: write(d, (120, 640), 'PetFinder.my already writes to its past donors', 72, INK, 'head'); write(d, (120, 760), '“does keep records and reach out to past donors”, the host in the contest forum', 36, MUT)
    return np.asarray(im)
def petfinder(t, m, e): return steps(t, m, news_card)
@lru_cache(None)
def title():
    im = Image.new('RGBA', (W, STAGE)); d = ImageDraw.Draw(im); write(d, (1060, 130), 'Pass the Bowl', 118, INK, 'head'); write(d, (1064, 300), 'bowl.nova01.click', 50, DEEP, 'bold'); write(d, (1064, 376), 'github.com/Obrazcoff/pass-the-bowl', 36, DEEP)
    write(d, (1064, 452), 'Example animals and people. Simulated payments. AI drawings and voice.', 25, INK, width=760); return np.asarray(im).astype(float)
def end(t, m, e):
    f = np.array(cover('bruno-home', W, STAGE, 1, .5, .3)); k = ease(t, m[1] - .2, m[1] + .4)
    if k > 0: x = title()[90:560, 1040:].copy(); x[..., 3] *= k; dab(f, x, 1040, 90)
    return f
SCENES = dict(bruno=bruno, pitch=pitch, petfinder=petfinder, money=money, fund=fund, table=table, list=people, model=model, test=test, pilot=pilot, donor=donor, gift=gift, cost=cost, end=end)

def even(text, f):
    if f.getlength(text) <= 1720: return [text]
    w = text.split(' '); return min(([' '.join(w[:i]), ' '.join(w[i:])] for i in range(1, len(w))), key=lambda p: max(map(f.getlength, p)) - 500 * (p[0][-1] in ',:.'))   # rather break at a comma
@lru_cache(None)
def band(text):
    im = Image.new('RGB', (W, H - STAGE), INK); d = ImageDraw.Draw(im); f = font(38, 'bold'); ls = even(text, f) if text else []
    for i, l in enumerate(ls): d.text((W / 2, (H - STAGE) / 2 + (i - (len(ls) - 1) / 2) * 50), l, font=f, fill='white', anchor='mm')
    return np.asarray(im)
def frame(t, rows, scenes):
    names = list(scenes); k = max(i for i, s in enumerate(names) if t >= scenes[s][0]); draw = lambda s, u: SCENES[s](u, scenes[s][2], scenes[s][1]); start = scenes[names[k]][0]; f = draw(names[k], t)
    if k and t - start < .3: f = mix(draw(names[k - 1], start), f, (t - start) / .3)                # short dissolve between scenes
    text = next((c for _, _, a, b, c in reversed(rows) if t >= a - .05), ''); return np.concatenate([f, band(text)])

CLICKS = json.loads((SHOTS / 'clicks.json').read_text()) if (SHOTS / 'clicks.json').exists() else {}
def stamp(t): ms = round(t * 1000); return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'
def part(a, b, path):                                                           # frames a..b into one piece of the film
    rows, scenes, _ = plan()
    p = subprocess.Popen([FFMPEG, '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
        *os.environ.get('VENC', '-c:v h264_nvenc -preset p6 -rc vbr -cq 20 -b:v 0 -bf 0 -g 50').split(), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', str(path)], stdin=subprocess.PIPE)
    for i in range(a, b): p.stdin.write(frame(i / FPS, rows, scenes).tobytes())
    p.stdin.close()
    if p.wait(): raise SystemExit('ffmpeg failed')
def film():
    rows, scenes, total = plan(); n = round(total * FPS); k = 3; cut = [n * i // k for i in range(k + 1)]; parts = [OUT / f'part{i}.mp4' for i in range(k)]
    (OUT / 'pass-the-bowl-draft.srt').write_text('\n'.join(f'{i + 1}\n{stamp(a)} --> {stamp(b)}\n{c}\n' for i, _, a, b, c in rows), encoding='utf-8')
    run = [subprocess.Popen([sys.executable, __file__, 'part', str(cut[i]), str(cut[i + 1]), str(parts[i])]) for i in range(k)]
    if any([r.wait() for r in run]): raise SystemExit('a part failed')
    with wave.open(str(VOICE / '00.wav')) as w: rate = w.getframerate()
    track = np.zeros(round(total * rate), '<i2')
    for i, _, a, _, _ in rows:
        with wave.open(str(VOICE / f'{i:02d}.wav')) as w: s = np.frombuffer(w.readframes(w.getnframes()), '<i2')
        track[round(a * rate):round(a * rate) + len(s)] = s
    with wave.open(str(OUT / 'voice.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(track.tobytes())
    (OUT / 'parts.txt').write_text(''.join(f"file '{p.name}'\n" for p in parts)); out = OUT / 'pass-the-bowl-draft.mp4'
    subprocess.run([FFMPEG, '-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-i', str(OUT / 'parts.txt'), '-i', str(OUT / 'voice.wav'), '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', str(out)], check=True)
    for p in parts + [OUT / 'parts.txt', OUT / 'voice.wav']: p.unlink()
    print(out.name, f'{total:.1f} s, {out.stat().st_size / 1e6:.1f} MB')
def stills(folder):
    rows, scenes, total = plan(); folder = Path(folder); folder.mkdir(parents=True, exist_ok=True)
    for i, s, a, b, _ in rows: Image.fromarray(frame(b - .15, rows, scenes)).save(folder / f'{i:02d}-{s}.png')
def poster():                                                                  # the cover for the Kaggle gallery and the YouTube thumbnail
    im = cover('cover', 1920, 1080, 1, 1, .55); d = ImageDraw.Draw(im); write(d, (84, 90), 'Pass', 162, 'white', 'head'); write(d, (84, 262), 'the Bowl', 162, 'white', 'head')
    write(d, (90, 500), 'Who should a shelter write to next?', 56, 'white', 'bold', width=430, lead=1.25); (OUT / 'youtube').mkdir(parents=True, exist_ok=True)
    im.save(ROOT / 'screens' / '0-cover.jpg', quality=94); im.resize((1280, 720), Image.LANCZOS).save(OUT / 'youtube' / 'thumbnail.jpg', quality=92)
if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else ''
    if what == 'voice': make_voice()
    elif what == 'text': one_text()
    elif what == 'split': split(sys.argv[2])
    elif what == 'part': part(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
    elif what == 'stills': stills(sys.argv[2])
    elif what == 'video': film()
    elif what == 'cover': poster()
    else: raise SystemExit(__doc__)
    if what in ('voice', 'split', 'stills'):
        rows, scenes, total = plan(); print(f'{total:.1f} s in all'); [print(f'{int(a // 60)}:{a % 60:04.1f}-{int(b // 60)}:{b % 60:04.1f} {s}') for s, (a, b, _) in scenes.items()]
