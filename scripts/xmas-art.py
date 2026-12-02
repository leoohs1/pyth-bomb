"""Gift Rush: transforma as folhas que o ChatGPT gerou nas imagens do jogo (public/xmas/art) + src/xmas/artData.js.

Uso:  python scripts/xmas-art.py <pasta com as folhas>      (ex.: Downloads/gift-rush-arte)
Precisa de Pillow e numpy (o .venv da pasta Pyth Q3 Video tem).

Fundo verde (#00FF00) ou magenta (#FF00FF, nas folhas com coisas verdes: árvores, guirlandas).
Cada desenho é achado pelos espaços de fundo entre eles e salvo a 64 px por unidade do mundo.
Pra casas/prédios/árvores, artData.js guarda largura, altura e o "perfil do topo" (onde o trenó bate).
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

PX = 64       # pixels por unidade do mundo
PROF_N = 24   # amostras do perfil do topo
ROOT = Path(__file__).resolve().parent.parent


def key(img, bg):
    a = np.asarray(img.convert('RGBA')).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    if bg == 'green':
        hit = (g > 120) & (g > r + 60) & (g > b + 60)
        spill = (~hit) & (g > np.maximum(r, b) + 20)
        fix = (1, np.maximum(r, b) + 10)
    else:  # magenta
        hit = (r > 120) & (b > 120) & (g < np.minimum(r, b) - 60)
        spill = (~hit) & (np.minimum(r, b) > g + 40) & (np.abs(r - b) < 60)
        fix = None
    out = a.copy()
    out[..., 3] = np.where(hit, 0, 255)
    if fix:
        out[..., fix[0]] = np.where(spill, fix[1], out[..., fix[0]])
    else:
        m = np.minimum(np.maximum(r, b), g + 40)
        out[..., 0] = np.where(spill, m, out[..., 0]); out[..., 2] = np.where(spill, m, out[..., 2])
    return Image.fromarray(out.clip(0, 255).astype(np.uint8), 'RGBA')


def segments(profile, min_gap, min_len):
    on = profile > 0
    segs, start = [], None
    for i, v in enumerate(on):
        if v and start is None: start = i
        if not v and start is not None: segs.append([start, i]); start = None
    if start is not None: segs.append([start, len(on)])
    merged = []
    for s in segs:
        if merged and s[0] - merged[-1][1] < min_gap: merged[-1][1] = s[1]
        else: merged.append(s)
    return [s for s in merged if s[1] - s[0] >= min_len]


def split(img, gap=18):
    """acha cada desenho (manchas ligadas, juntando pedacinhos a menos de `gap` px) e agrupa em linhas"""
    import cv2
    alpha = (np.asarray(img)[..., 3] > 0).astype(np.uint8)
    grown = cv2.dilate(alpha, np.ones((gap, gap), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(grown, connectivity=8)
    boxes = []
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        if w < 30 or h < 30: continue  # sujeira
        m = (lab[y:y + h, x:x + w] == i) & (alpha[y:y + h, x:x + w] > 0)
        ys, xs = np.where(m)
        boxes.append((x + xs.min(), y + ys.min(), x + xs.max() + 1, y + ys.max() + 1))
    # linhas: pelo "pé" do desenho (embaixo), que é onde a folha alinha cada linha
    boxes.sort(key=lambda b: b[3])
    rows = []
    for b in boxes:
        if rows and abs(b[3] - rows[-1][-1][3]) < 60: rows[-1].append(b)
        else: rows.append([b])
    return [sorted(r, key=lambda b: b[0]) for r in rows]


def hard_resize(img, w, h):
    small = img.resize((max(1, round(w)), max(1, round(h))), Image.BOX)
    a = np.asarray(small).copy()
    a[..., 3] = np.where(a[..., 3] >= 110, 255, 0)
    return Image.fromarray(a, 'RGBA')


def top_profile(img):
    a = np.asarray(img)[..., 3] > 0
    h, w = a.shape
    prof = []
    for i in range(PROF_N):
        x0, x1 = int(i * w / PROF_N), max(int((i + 1) * w / PROF_N), int(i * w / PROF_N) + 1)
        col = a[:, x0:x1].any(1)
        ys = np.where(col)[0]
        prof.append(round(float(ys[0]) / PX, 3) if len(ys) else round(h / PX, 3))
    return prof


def no_red_nose(img):
    """renas: o focinho vermelho vira marrom escuro (só na ponta da cabeça, lá em cima à direita)"""
    a = np.asarray(img).copy().astype(np.int16)
    h, w = a.shape[:2]
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    red = (r > 170) & (g < 90) & (b < 90)
    zone = np.zeros_like(red); zone[: int(h * 0.5), int(w * 0.72):] = True
    m = red & zone
    a[..., 0] = np.where(m, 70, r); a[..., 1] = np.where(m, 40, g); a[..., 2] = np.where(m, 30, b)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


# folha -> fundo, e por linha: [(nome, largura no mundo)], 'same' = mesma escala pra linha toda (quadros de animação)
SHEETS = {
    'xmas-01-sleigh.png': ('green', [
        {'items': [('sleigh', 3.1)]},
        {'items': [('deer-1', 1.4), ('deer-2', 1.4), ('deer-3', 1.4), ('deer-4', 1.4)], 'same': True, 'fix': lambda im, nm: no_red_nose(im)},
    ]),
    'xmas-02-town.png': ('magenta', [
        {'items': [('house-1', 3.3), ('house-2', 3.3), ('house-3', 3.3)], 'prof': True},
        {'items': [('tower-1', 2.2), ('tower-2', 2.2), ('tower-3', 2.2)], 'prof': True},
        {'items': [('tree-1', 1.3), ('tree-2', 1.9), ('snowman', 1.1)], 'prof': True},
    ]),
    'xmas-03-items.png': ('green', [
        {'items': [('gift-1', 0.62), ('gift-2', 0.62), ('gift-3', 0.62), ('gift-gold', 0.85)]},
        {'items': [('cane', 0.7), ('magnet', 0.75), ('star', 0.85)]},
        {'items': [('crow-1', 1.0), ('crow-2', 1.0), ('cloud', 2.9), ('rocket', 0.6)], 'fix': lambda im, nm: im.transpose(Image.FLIP_LEFT_RIGHT) if nm.startswith('crow') else im},
    ]),
}
FULL = {'xmas-04-far.png': 'bg-far'}            # imagem inteira, sem recorte
BANDS = {'xmas-05-near.png': ('magenta', 'bg-near')}  # faixa larga com fundo pra tirar


def main():
    src = Path(sys.argv[1])
    out = ROOT / 'public' / 'xmas' / 'art'
    out.mkdir(parents=True, exist_ok=True)
    data = {}
    for name, (bg, rows) in SHEETS.items():
        f = src / name
        if not f.exists():
            print('falta', name); continue
        img = key(Image.open(f), bg)
        found = split(img)
        print(name, [len(r) for r in found])
        if len(found) != len(rows):
            print('  !! linhas', len(found), 'esperava', len(rows)); continue
        for spec, boxes in zip(rows, found):
            items = spec['items']
            if len(boxes) != len(items):
                print('  !! linha com', len(boxes), 'desenhos, esperava', len(items), boxes); continue
            ref = max(b[2] - b[0] for b in boxes)
            for (nm, ww), bx in zip(items, boxes):
                crop = img.crop(bx)
                if spec.get('fix'): crop = spec['fix'](crop, nm)
                scale = ww * PX / (ref if spec.get('same') else crop.width)
                res = hard_resize(crop, crop.width * scale, crop.height * scale)
                res.save(out / f'{nm}.png')
                if spec.get('prof'):
                    data[nm] = {'w': round(res.width / PX, 3), 'h': round(res.height / PX, 3), 'prof': top_profile(res)}
                print('  ', nm, res.size)
    for name, nm in FULL.items():
        f = src / name
        if f.exists():
            im = Image.open(f).convert('RGB')
            im = im.resize((round(im.width * 720 / im.height), 720), Image.LANCZOS)
            im.save(out / f'{nm}.webp', quality=88); print('  ', nm, im.size)
    for name, (bg, nm) in BANDS.items():
        f = src / name
        if f.exists():
            im = key(Image.open(f), bg)
            a = np.asarray(im)[..., 3] > 0
            ys = np.where(a.any(1))[0]
            im = im.crop((0, ys[0], im.width, ys[-1] + 1))
            im = hard_resize(im, im.width * 360 / im.height, 360)
            im.save(out / f'{nm}.webp', quality=88); print('  ', nm, im.size)
    if data:
        js = ROOT / 'src' / 'xmas' / 'artData.js'
        old = {}
        if js.exists():
            txt = js.read_text(encoding='utf-8')
            old = json.loads(txt[txt.index('{'): txt.rindex('}') + 1])
        old.update(data)
        js.write_text('// gerado por scripts/xmas-art.py: tamanho (unidades do mundo) e perfil do topo de cada desenho do chão\n'
                      'export const ART = {\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in old.items()) + '\n}\n',
                      encoding='utf-8')
        print('artData.js', list(old))


if __name__ == '__main__':
    main()
