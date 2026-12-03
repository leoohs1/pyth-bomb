// PYTH HQ (nome provisório) — o mapa da central da Pyth, em casas (1 casa = 1 unidade).
// Regras puras: roda igual no navegador e no servidor (server/hq.js). Nada de tela aqui.
// O mapa é montado por retângulos (salas + corredores) cavados num bloco de parede; as estações
// (tarefas), painéis de conserto, dutos (atalhos dos Marines) e o botão de alerta ficam em coordenadas.

export const W = 46
export const H = 30

// salas: id, nome que aparece na tela, retângulo (x, y, largura, altura em casas)
export const ROOMS = [
  { id: 'server', name: 'Server Room', x: 1, y: 1, w: 12, h: 9 },
  { id: 'cafe', name: 'Cafe', x: 17, y: 1, w: 12, h: 8 },
  { id: 'lab', name: 'Price Lab', x: 33, y: 1, w: 12, h: 9 },
  { id: 'cables', name: 'Cable Hub', x: 1, y: 12, w: 10, h: 8 },
  { id: 'atrium', name: 'Oracle Atrium', x: 16, y: 11, w: 14, h: 9 },
  { id: 'publish', name: 'Publisher Gate', x: 35, y: 12, w: 10, h: 8 },
  { id: 'cooling', name: 'Cooling', x: 1, y: 22, w: 12, h: 7 },
  { id: 'storage', name: 'Storage', x: 17, y: 22, w: 12, h: 7 },
  { id: 'dock', name: 'Delivery Dock', x: 33, y: 22, w: 12, h: 7 },
]

// corredores (sem nome)
const HALLS = [
  { x: 13, y: 4, w: 4, h: 3 }, { x: 29, y: 4, w: 4, h: 3 },
  { x: 11, y: 14, w: 5, h: 3 }, { x: 30, y: 14, w: 5, h: 3 },
  { x: 13, y: 24, w: 4, h: 3 }, { x: 29, y: 24, w: 4, h: 3 },
  { x: 21, y: 9, w: 3, h: 2 }, { x: 21, y: 20, w: 3, h: 2 },
  { x: 5, y: 10, w: 3, h: 2 }, { x: 5, y: 20, w: 3, h: 2 },
  { x: 38, y: 10, w: 3, h: 2 }, { x: 38, y: 20, w: 3, h: 2 },
]

// móveis (arte em public/hq/art): x, y, w, h = casas que ele ocupa; solid = ninguém atravessa e
// tapa a visão (bom esconderijo). A imagem é desenhada com o pé no fundo do retângulo.
export const PROPS = [
  // Server Room: duas fileiras de racks com passagens
  ...[3, 4, 5, 8, 9, 10].map((x, i) => ({ art: i % 2 ? 'rack-2' : 'rack-1', x, y: 4, w: 1, h: 1, solid: true })),
  ...[5, 6, 7, 8].map((x, i) => ({ art: i % 2 ? 'rack-1' : 'rack-2', x, y: 6, w: 1, h: 1, solid: true })),
  // Cafe
  { art: 'table', x: 20, y: 5, w: 1, h: 1, solid: true }, { art: 'table', x: 25, y: 5, w: 1, h: 1, solid: true },
  { art: 'vending', x: 24, y: 1, w: 1, h: 1, solid: true }, { art: 'cooler', x: 22, y: 1, w: 1, h: 1, solid: true },
  { art: 'sofa', x: 17, y: 7, w: 2, h: 1, solid: true },
  // Price Lab
  { art: 'screen', x: 37, y: 1, w: 3, h: 1, solid: true }, { art: 'desk', x: 37, y: 6, w: 2, h: 1, solid: true },
  // Cable Hub
  { art: 'spool', x: 8, y: 13, w: 1, h: 1, solid: true }, { art: 'spool', x: 2, y: 16, w: 1, h: 1, solid: true },
  // Oracle Atrium (o emblema é desenho no chão, não ocupa casa)
  { art: 'emblem', x: 20, y: 13, w: 5, h: 5, floor: true },
  { art: 'gifts', x: 16, y: 11, w: 1, h: 1, solid: true }, { art: 'gifts', x: 29, y: 19, w: 1, h: 1, solid: true },
  { art: 'sofa', x: 26, y: 11, w: 2, h: 1, solid: true },
  // Publisher Gate
  { art: 'screen', x: 38, y: 12, w: 3, h: 1, solid: true }, { art: 'desk', x: 39, y: 15, w: 2, h: 1, solid: true },
  // Cooling
  ...[6, 7, 8].map((x) => ({ art: 'rack-2', x, y: 25, w: 1, h: 1, solid: true })),
  // Storage
  { art: 'crates', x: 22, y: 24, w: 2, h: 1, solid: true }, { art: 'crates', x: 24, y: 27, w: 2, h: 1, solid: true },
  { art: 'gifts', x: 28, y: 28, w: 1, h: 1, solid: true },
  // Delivery Dock
  { art: 'crates', x: 39, y: 23, w: 2, h: 1, solid: true }, { art: 'spool', x: 37, y: 27, w: 1, h: 1, solid: true },
]

// a grade: 1 = parede, 2 = móvel sólido, 0 = chão. GRID[y][x]
export const GRID = (() => {
  const g = Array.from({ length: H }, () => new Array(W).fill(1))
  for (const r of [...ROOMS, ...HALLS]) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) g[y][x] = 0
  for (const p of PROPS) if (p.solid) for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) g[y][x] = 2
  return g
})()

export const isWall = (x, y) => {
  const cx = Math.floor(x), cy = Math.floor(y)
  return cx < 0 || cy < 0 || cx >= W || cy >= H || GRID[cy][cx] !== 0
}

export function roomAt(x, y) {
  for (const r of ROOMS) if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return r
  return null
}

// tipos de tarefa: nome, tempo mínimo aberto (o servidor confere, pra ninguém "terminar" na hora)
export const TASK_TYPES = {
  cables: { name: 'Connect the cables', min: 2.0 },
  median: { name: 'Pick the true price', min: 1.5 },
  cool: { name: 'Cool the servers', min: 2.5 },
  reboot: { name: 'Reboot the node', min: 2.0 },
  sign: { name: 'Sign the price update', min: 1.2 },
  coffee: { name: 'Brew the coffee', min: 2.0 },
  fetch: { name: 'Pick up a data crate', min: 1.0 },
  deliver: { name: 'Deliver the data crate', min: 1.0 },
}

// estações: onde cada tarefa é feita (x, y = centro, em casas)
export const STATIONS = [
  { id: 's1', type: 'cables', x: 3.5, y: 13.5 },
  { id: 's2', type: 'cables', x: 10.5, y: 2.5 },
  { id: 's3', type: 'reboot', x: 2.5, y: 7.5 },
  { id: 's4', type: 'median', x: 36.5, y: 2.5 },
  { id: 's5', type: 'median', x: 42.5, y: 7.5 },
  { id: 's6', type: 'sign', x: 43.5, y: 14.5 },
  { id: 's7', type: 'cool', x: 3.5, y: 26.5 },
  { id: 's8', type: 'cool', x: 6.5, y: 2.5 },
  { id: 's9', type: 'fetch', x: 19.5, y: 27.5 },
  { id: 's10', type: 'deliver', x: 42.5, y: 27.5 },
  { id: 's11', type: 'coffee', x: 19.5, y: 2.5 },
  { id: 's12', type: 'reboot', x: 35.5, y: 23.5 },
  { id: 's13', type: 'sign', x: 27.5, y: 7.5 },
  { id: 's14', type: 'cables', x: 27.5, y: 23.5 },
]
export const stationById = (id) => STATIONS.find((s) => s.id === id)

// painéis de conserto das sabotagens
export const FIX = {
  lights: [{ id: 'f1', x: 9.5, y: 18.5 }],                              // apagão: 1 painel no Cable Hub
  stale: [{ id: 'f2', x: 40.5, y: 2.5 }, { id: 'f3', x: 36.5, y: 18.5 }], // preço velho: 2 painéis ao mesmo tempo
}

// dutos de cabos: os Marines entram num e saem nos vizinhos do mesmo grupo
export const VENTS = [
  { id: 'v1', x: 11.5, y: 8.5, group: 'a' }, { id: 'v2', x: 2.5, y: 18.5, group: 'a' }, { id: 'v3', x: 11.5, y: 23.5, group: 'a' },
  { id: 'v4', x: 34.5, y: 8.5, group: 'b' }, { id: 'v5', x: 43.5, y: 18.5, group: 'b' }, { id: 'v6', x: 34.5, y: 27.5, group: 'b' },
  { id: 'v7', x: 28.5, y: 1.5, group: 'c' }, { id: 'v8', x: 17.5, y: 27.5, group: 'c' },
]
export const ventById = (id) => VENTS.find((v) => v.id === id)
export const ventLinks = (id) => { const v = ventById(id); return v ? VENTS.filter((o) => o.group === v.group && o.id !== id).map((o) => o.id) : [] }

// botão de alerta (reunião) no meio do Atrium; todo mundo nasce em volta dele
export const ALERT = { x: 22.5, y: 15.5 }
export function spawnPoint(i, n) {
  const a = (i / Math.max(1, n)) * Math.PI * 2
  return { x: ALERT.x + Math.cos(a) * 2.6, y: ALERT.y + Math.sin(a) * 2.2 }
}
