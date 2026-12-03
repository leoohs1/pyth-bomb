"""PYTH HQ: corta as folhas que o ChatGPT gerou (fundo verde #00FF00 ou magenta) nas imagens do mapa (public/hq/art).

Uso:  python scripts/hq-art.py <pasta com as folhas>      (ex.: Downloads/pyth-hq-arte)
Usa as mesmas funções do scripts/xmas-art.py (tirar o fundo, achar cada desenho, reduzir sem borrar).
Tudo sai a 64 px por casa do mapa; a largura de cada desenho (em casas) está na tabela SHEETS.
Pisos (folha de ladrilhos) saem como quadrados de 64x64 que o jogo repete pelo chão.
"""
import importlib.util
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('xmas_art', ROOT / 'scripts' / 'xmas-art.py')
xa = importlib.util.module_from_spec(spec)
spec.loader.exec_module(xa)
key, split, hard_resize = xa.key, xa.split, xa.hard_resize
PX = 64

# folha -> (fundo, linhas de [(nome, largura em casas)])
SHEETS = {
    'hq-01-stations.png': ('green', [
        [('st-cables', 1.0), ('st-median', 1.0), ('st-cool', 1.05), ('st-reboot', 0.95)],
        [('st-sign', 0.8), ('st-coffee', 0.85), ('st-fetch', 1.05), ('st-deliver', 1.1)],
        [('vent', 0.95), ('alert', 1.35), ('fix-lights', 0.85), ('fix-stale', 0.9)],
    ]),
    'hq-02-props.png': ('green', [
        [('rack-1', 1.0), ('rack-2', 1.0), ('desk', 1.7), ('screen', 2.2)],
        [('table', 1.8), ('sofa', 2.0), ('vending', 0.95), ('cooler', 0.7)],
        [('crates', 1.4), ('spool', 0.9), ('gifts', 1.1), ('emblem', 3.6)],
    ]),
}
TILES = {'hq-03-floors.png': ('green', ['fl-server', 'fl-cafe', 'fl-lab', 'fl-cables', 'fl-atrium', 'fl-publish', 'fl-cooling', 'fl-storage', 'fl-dock', 'fl-hall', 'wall-face', 'wall-top'])}


def cut_tile(img, box, inset=0.12):
    """pega o miolo do ladrilho (sem a borda, que costuma ter sombra) e reduz pra 64x64"""
    x0, y0, x1, y1 = box
    dx, dy = int((x1 - x0) * inset), int((y1 - y0) * inset)
    c = img.crop((x0 + dx, y0 + dy, x1 - dx, y1 - dy)).convert('RGB')
    return c.resize((PX, PX), Image.BOX)


def main():
    src = Path(sys.argv[1])
    out = ROOT / 'public' / 'hq' / 'art'
    out.mkdir(parents=True, exist_ok=True)
    only = set(sys.argv[2:])
    for name, (bg, rows) in SHEETS.items():
        f = src / name
        if not f.exists() or (only and name not in only):
            print('pulando', name); continue
        img = key(Image.open(f), bg)
        found = split(img)
        print(name, [len(r) for r in found])
        if len(found) != len(rows):
            print('  !! linhas', len(found), 'esperava', len(rows)); continue
        for items, boxes in zip(rows, found):
            if len(boxes) != len(items):
                print('  !! linha com', len(boxes), 'desenhos, esperava', len(items), boxes); continue
            for (nm, ww), bx in zip(items, boxes):
                crop = img.crop(bx)
                scale = ww * PX / crop.width
                res = hard_resize(crop, crop.width * scale, crop.height * scale)
                res.save(out / f'{nm}.png')
                print('  ', nm, res.size)
    for name, (bg, names) in TILES.items():
        f = src / name
        if not f.exists() or (only and name not in only):
            print('pulando', name); continue
        img = key(Image.open(f), bg)
        boxes = [b for row in split(img) for b in row]
        print(name, len(boxes), 'ladrilhos')
        if len(boxes) != len(names):
            print('  !! esperava', len(names)); continue
        for nm, bx in zip(names, boxes):
            cut_tile(img, bx).save(out / f'{nm}.png')
            print('  ', nm)


if __name__ == '__main__':
    main()
