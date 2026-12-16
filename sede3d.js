// Sede 3D do cluchK · etapa A (quarto dos pais) + etapa B (apartamento 2 quartos).
// DESIGN-QUARTO.md 4.3/4.4 · PLANO-QUARTO-A.md · PLANO-APTO-B.md
// Módulo carregado só quando a Sede abre numa casa com 3D (import dinâmico no index.html).
// Regras: 3D liso (nunca pixelado), cabeça dos bonecos não mexe sozinha, móveis em 1,2x as fichas.
// Aprovados: corpo do CEO, mesa, kit, cadeira, ar-condicionado e quadro tático (PLANO-3D.md).
// Todo o resto é CAIXA PROVISÓRIA (userData.provisorio) até ter ficha + imagem dele + modelo.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as clonaEsqueleto } from 'three/addons/utils/SkeletonUtils.js';

const ESC = 1.2;                                   // móveis 1,2x as fichas (escolha dele, 15/12)
let MOD = 3.6;                                     // lado do cômodo: o quarto fica 3,6; o apartamento cresce (pedido dele, 15/12)
const MOD_CASA = { quarto: 3.6, apto: 4.4, casa: 4.8, grande: 5.4 };
const ALTA = 3.0, BAIXA = 0.9, ESP = 0.12;
const EST = { cadeiraZ: 0.124, mesaZ: 0.563, profMesa: 0.7 * ESC, largMesa: 1.4 * ESC }; // tools3d/blender_ceo_sentado.py
const ASSENTO = 0.58;                              // altura do assento da cadeira aprovada (1,2x)
const NOMES = { 'comodo:escritorio': 'Escritório · Divisões', 'comodo:recepcao': 'Recepção · Troféus', 'comodo:academia': 'Academia', pc: 'PC · Mercado', porta: 'Porta · Mudar de casa', estante: 'Estante · Troféus', quadro: 'Mural · Agenda', cama: 'Sua cama' };

// planta de cada casa: módulos quadrados de MOD m. Parede "alta" = de fora; "baixa" = divisória (a câmera vê por cima)
const PLANTAS = {
  quarto: () => ({ mods: [{ k: 'dono', x: 0, z: 0, fundo: 'alta', esq: 'alta' }],
    cam: { alvo: [-0.15, 0.95, -0.4], raio: 5.5, alt: 3.4, ang: 0.55 } }),
  apto: (o = {}) => ({ mods: [
      { k: 'dono', x: -MOD, z: -MOD / 2, fundo: 'alta', esq: 'alta' },
      { k: 'quartos', x: 0, z: -MOD / 2, fundo: 'alta', esq: 'baixa' },
      { k: 'estudio', x: MOD, z: -MOD / 2, fundo: 'alta', esq: 'baixa' },
      { k: 'treino', x: -MOD, z: MOD / 2, fundo: 'baixa', esq: 'alta' },
      { k: 'cozinha', x: 0, z: MOD / 2, fundo: 'baixa', esq: 'baixa' },
      { k: 'lazer', x: MOD, z: MOD / 2, fundo: 'baixa', esq: 'baixa' },
      ...(o.escritorio ? [{ k: 'escritorio', x: 2 * MOD, z: MOD / 2, fundo: 'alta', esq: 'baixa' }] : [])],   // FASE 5: times das divisões
    cam: o.escritorio ? { alvo: [-0.2 + MOD * 0.5, 0.2, 0.5], raio: 17.5 * MOD / 3.6, alt: 11.4 * MOD / 3.6, ang: 0.5 }
      : { alvo: [-0.2, 0.2, 0.5], raio: 15.5 * MOD / 3.6, alt: 10.2 * MOD / 3.6, ang: 0.5 } }),
};
// etapa D: casa no subúrbio e Gamehouse. Grade de cômodos + escritório à direita + quintal
function grade(lin, o = {}) {
  const C = lin[0].length, L = lin.length, mods = [];
  lin.forEach((linha, i) => linha.forEach((k, j) => mods.push({ k, x: (j - (C - 1) / 2) * MOD, z: (i - (L - 1) / 2) * MOD, fundo: i === 0 ? 'alta' : 'baixa', esq: j === 0 ? 'alta' : 'baixa' })));
  if (o.escritorio) mods.push({ k: 'escritorio', x: ((C - 1) / 2 + 1) * MOD, z: ((L - 1) / 2) * MOD, fundo: 'alta', esq: 'baixa' });
  const W = (C + (o.escritorio ? 1 : 0)) * MOD, cx = o.escritorio ? MOD / 2 : 0;
  return { mods, quintal: true, cam: { alvo: [cx - 0.2, 0.2, 1.6], raio: 0.95 * W + 9, alt: 0.6 * W + 6.5, ang: 0.5 } };
}
PLANTAS.casa = o => grade([['dono', 'quartos', 'estudio'], ['treino', 'cozinha', 'lazer']], o);
PLANTAS.grande = o => grade([['recepcao', 'dono', 'quartos', 'estudio'], ['academia', 'treino', 'cozinha', 'lazer']], o);
const PISO = { recepcao: 'madeira', academia: 'carpete', escritorio: 'carpete', dono: 'madeira', quartos: 'madeira', estudio: 'carpete', treino: 'carpete', cozinha: 'azulejo', lazer: 'carpete' };
const PAREDE = {                                   // cor da parede por nível 1/2/3
  dono: [0x8f8a99, 0x55467a, 0x2c2342], quartos: [0x9aa3b5, 0x5d6b8a, 0x3b4766], estudio: [0x7d7790, 0x4b3a6e, 0x2a1f45],
  escritorio: [0x6f6a80, 0x3d3556, 0x241d38], recepcao: [0x3b3352, 0x3b3352, 0x3b3352], academia: [0x4a5568, 0x4a5568, 0x4a5568], treino: [0x8a8f99, 0x3f4a5e, 0x1f2638], cozinha: [0xc9c2b0, 0xb7c9b5, 0x8fb39a], lazer: [0x9c8f86, 0x7a5d8f, 0x4b3366] };
const PELES = [0xf1c9a5, 0xe0ac69, 0xc68642, 0x8d5524, 0x5c3a21, 0xffdbac, 0xd4a27a];
const CABELOS = [0x1b1b1f, 0x3b2416, 0x6b3e1f, 0xc9a25a, 0x2b2b3a, 0x7a1f1f, 0x101018];
const MAX_GENTE = 18;

let R = null;                                      // tudo da cena montada (null = desmontado)

export function pode3D() {
  if (innerWidth < 900) return false;
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; }
}

export async function monta(el, opc) {
  if (R) desmonta();
  const casa = PLANTAS[opc.casa] ? opc.casa : 'quarto';
  MOD = MOD_CASA[casa]; const P = PLANTAS[casa](opc);
  const r = R = { el, opc, casa, escritorio: !!(opc.escritorio && casa !== 'quarto'), alvos: [], mods: {}, gente: [], nomes: {}, hover: null, vivo: true, pronto: false, ultimo: {}, tex: {},
    marcas: new Map(), baloes: [], porNick: {} };
  const renderer = r.renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'cena3d';
  el.appendChild(renderer.domElement);
  const dica = r.dica = document.createElement('div'); dica.className = 'dica3d'; el.appendChild(dica);
  const camada = r.camada = document.createElement('div'); camada.className = 'camada3d'; el.appendChild(camada); // humor, CEO e balões por cima
  const scene = r.scene = new THREE.Scene(); scene.background = new THREE.Color(0x14111c);
  const camera = r.camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 80);

  // luz
  r.ceu = new THREE.HemisphereLight(0xe8e2ff, 0x2a2238, 1.1); scene.add(r.ceu);
  const sol = r.sol = new THREE.DirectionalLight(0xfff4e6, 2.0);
  const xs = P.mods.map(m => m.x), meioX = (Math.min(...xs) + Math.max(...xs)) / 2, largX = Math.max(...xs) - Math.min(...xs) + MOD;
  const grande = casa !== 'quarto', lado = grande ? Math.max(MOD * 2.1, largX * 0.62 + (P.quintal ? 2.5 : 0)) : 3.5;
  sol.position.set(4 + meioX, grande ? 10 + largX * 0.2 : 7, 5); sol.target.position.set(meioX, 0, 0); scene.add(sol.target); sol.castShadow = true; sol.shadow.mapSize.set(grande ? 2048 : 1024, grande ? 2048 : 1024);
  Object.assign(sol.shadow.camera, { left: -lado, right: lado, top: lado, bottom: -lado, near: 1, far: 30 });
  sol.shadow.bias = -0.0008; scene.add(sol);
  r.ajustaCamera = () => redimensiona(r);
  r.ro = new ResizeObserver(() => redimensiona(r)); r.ro.observe(el); redimensiona(r);

  // modelos aprovados primeiro (as estações e o time dependem deles)
  const loader = new GLTFLoader();
  const carrega = arq => new Promise((ok, erro) => loader.load('arte/3d/' + arq, ok, undefined, erro));
  const nomesGlb = ['ceo', 'cadeira', 'mesa', 'kit', 'ar', 'quadro', 'cama', 'estante', 'porta', 'janela', 'poster'];
  const glbs = await Promise.all(nomesGlb.map(n => carrega(n + '.glb')));
  if (!r.vivo) return;                              // desmontaram enquanto carregava
  r.glb = Object.fromEntries(nomesGlb.map((n, i) => [n, glbs[i]]));

  r.quintal = !!P.quintal;
  if (P.quintal) quintal(r, P.mods);
  for (const p of P.mods) montaModulo(r, p);

  // câmera: balança devagar; arrastar gira; clique sem arrastar = atalho
  const c = P.cam;
  r.base = { alvo: new THREE.Vector3(...c.alvo), raio: c.raio, alt: c.alt };
  r.cam = { alvo: r.base.alvo.clone(), raio: r.base.raio, alt: r.base.alt };
  r.angBase = c.ang; r.angManual = 0; r.tempoGiro = 0; r.t = 0;
  const cv = renderer.domElement, ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let baixo = null, ultX = 0;
  const acha = e => {
    const b = cv.getBoundingClientRect();
    ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(r.alvos, true)[0];
    let o = hit && hit.object; while (o && !o.userData.alvo) o = o.parent;
    return o ? o.userData.alvo : null;
  };
  cv.addEventListener('pointerdown', e => { baixo = { x: e.clientX, y: e.clientY }; ultX = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    if (baixo) { r.angManual -= (e.clientX - ultX) * 0.005; ultX = e.clientX; return; }
    marca(r, acha(e), e);
  });
  cv.addEventListener('pointerup', e => {
    const parado = baixo && Math.hypot(e.clientX - baixo.x, e.clientY - baixo.y) < 6; baixo = null;
    if (parado) { const a = acha(e); if (a) clica(a); }
  });
  cv.addEventListener('pointerleave', () => marca(r, null));
  r.acha = acha;

  const timer = r.timer = new THREE.Timer(); timer.connect(document);
  renderer.setAnimationLoop(() => {
    timer.update();
    if (!r.opc.ativo || !r.opc.ativo()) return;     // só desenha com a Sede na tela
    const dt = Math.min(Math.max(timer.getDelta(), 0), 0.1); r.t += dt; const t = r.t;
    if (r.casa !== 'quarto' && t > (r.proxPasseio ??= t + 8)) { r.proxPasseio = t + 7 + Math.random() * 6; passeia(r); }
    for (const p of r.gente) {
      if (!p.o.parent) continue;
      desmexe(p); p.mixer.update(dt);
      if (p.anda) passoAnda(p, dt, t);
      if (p.reage) passoReage(p, t); else if (!p.anda && p.o.position.y) p.o.position.y = 0;
      mexe(p, 'Spine02', Math.sin(t * 1.6 + p.fase) * 0.015, 0, 0);                   // respira
      if (p.digita && !p.anda) {                                                                  // digita (cabeça parada)
        mexe(p, 'L_Hand', Math.max(0, Math.sin(t * 14 + p.fase)) * 0.12, 0, 0);
        mexe(p, 'R_Hand', 0, 0, Math.sin(t * 3.1 + p.fase) * 0.08);
      }
    }
    // foco: a câmera vai até um cômodo por alguns segundos e volta
    const foco = r.foco && t < r.foco.ate ? r.foco : null;
    const alvo = foco ? foco.alvo : r.base.alvo, raio = foco ? 6.2 : r.base.raio, alt = foco ? 4.4 : r.base.alt;
    const k = Math.min(1, dt * 2.2);
    r.cam.alvo.lerp(alvo, k); r.cam.raio += (raio - r.cam.raio) * k; r.cam.alt += (alt - r.cam.alt) * k;
    if (!baixo) r.tempoGiro += dt;
    const bal = Math.sin(r.tempoGiro * 0.12) * (r.casa === 'quarto' ? 0.4 : 0.3);
    let ang = r.angBase + bal + r.angManual;
    ang = Math.min(1.3, Math.max(-0.2, ang)); r.angManual = ang - r.angBase - bal;
    const fa = foco ? 1 : (r.fatorAsp || 1);         // tela larga: chega mais perto; tela estreita: se afasta pra caber
    camera.position.set(r.cam.alvo.x + Math.sin(ang) * r.cam.raio * fa, r.cam.alt * fa, r.cam.alvo.z + Math.cos(ang) * r.cam.raio * fa);
    camera.lookAt(r.cam.alvo);
    renderer.render(scene, camera);
    desenhaCamada(r, t);
  });
  r.pronto = true;
  if (casa !== 'quarto') focaEm(r, 'treino', 2.5);  // chegou no apartamento: começa no treino e se afasta
  aplica(r, r.ultimo);
}

// estado vindo do jogo (index.html estado3D): {niveis, gente, nomes, corOrg, corCamiseta, noite, trofeus, podeMudar, deco, foco}
export function atualiza(e) {
  if (!R) return;
  Object.assign(R.ultimo, e);
  if (R.pronto) aplica(R, e);
}

function aplica(r, e) {
  if (e.nomes) r.nomes = e.nomes;
  const niveis = e.niveis || (e.nivel ? { dono: e.nivel } : null);
  if (niveis) for (const k in niveis) {
    const m = r.mods[k]; if (!m || niveis[k] === m.nivel) continue;
    const subiu = m.nivel && niveis[k] > m.nivel && k !== 'escritorio';
    aplicaNivel(r, m, niveis[k]);
    if (subiu && r.casa !== 'quarto') focaEm(r, k, 3);
  }
  if (e.noite != null) {
    r.ceu.intensity = e.noite ? 0.55 : 1.1; r.sol.intensity = e.noite ? 0.5 : 2.0;
    if (r.vidro) { r.vidro.color.setHex(e.noite ? 0x1c2448 : 0xa8d4ff); r.vidro.emissive.setHex(e.noite ? 0x0a0f24 : 0x3a5a80); }
  }
  if (e.trofeus != null && r.trofeus) r.trofeus.forEach((m, i) => { m.visible = i < e.trofeus; });
  if (e.podeMudar != null && r.portaBrilho) r.portaBrilho.visible = e.podeMudar;
  if (e.deco) { if (r.decoAr) r.decoAr.visible = !!e.deco.ar; if (r.decoQuadro) r.decoQuadro.visible = !!e.deco.quadro; }
  if (e.gente || e.corOrg || e.corCamiseta) poeGente(r, r.ultimo.gente || [], r.ultimo);
  if (e.divs && r.mods.escritorio) placas(r, e.divs);
  if (e.org) desenhaBanner(r, e.org);
  if (e.foco) focaEm(r, e.foco, 3);
}
// quintal da casa (provisório, blocos): grama, cerca baixa e árvores low-poly
function quintal(r, mods) {
  const xs = mods.map(m => m.x), zs = mods.map(m => m.z);
  const x0 = Math.min(...xs) - MOD / 2 - 1.2, x1 = Math.max(...xs) + MOD / 2 + 1.2, z0 = Math.min(...zs) - MOD / 2 - 1.2, z1 = Math.max(...zs) + MOD / 2 + 4.2;
  const g = new THREE.Group(); r.scene.add(g);
  const grama = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.1, z1 - z0), new THREE.MeshStandardMaterial({ color: 0x2f5d34, roughness: 1 }));
  grama.position.set((x0 + x1) / 2, -0.17, (z0 + z1) / 2); grama.receiveShadow = true; g.add(grama);
  const madeira = 0xd8cfc0;
  for (const [ax, az, bx, bz] of [[x0, z1, x1, z1], [x1, z0, x1, z1]]) {          // cerca na frente e na direita (o fundo e a esquerda ficam de parede)
    const comp = Math.hypot(bx - ax, bz - az), n = Math.floor(comp / 0.9);
    for (let i = 0; i <= n; i++) { const t = i / n; caixa(0.08, 0.6, 0.08, madeira, ax + (bx - ax) * t, 0.2, az + (bz - az) * t, g); }
    const tr = caixa(bx === ax ? 0.05 : comp, 0.06, bz === az ? 0.05 : comp, madeira, (ax + bx) / 2, 0.42, (az + bz) / 2, g); tr.castShadow = false;
  }
  const arvore = (x, z, s) => {
    caixa(0.22 * s, 1.1 * s, 0.22 * s, 0x5a3d26, x, 0.55 * s - 0.12, z, g);
    const copa = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85 * s, 0), new THREE.MeshStandardMaterial({ color: 0x3f8f46, roughness: 0.9, flatShading: true }));
    copa.position.set(x, 1.55 * s, z); copa.castShadow = true; g.add(copa);
  };
  arvore(x1 - 0.7, z1 - 0.9, 1.1); arvore(x0 + 0.8, z1 - 0.8, 0.9); arvore(x1 - 0.7, z0 + 0.9, 1.0);
}
// placa de cada divisão: fundo escuro, faixa na cor e o nome
function placas(r, divs) {
  r.mods.escritorio.placas.forEach((P, i) => {
    const d = divs[i]; P.pl.visible = !!d; if (!d) return;
    const chave = d.nome + d.cor; if (P.chave === chave) return; P.chave = chave;
    const g = P.cv.getContext('2d'); g.fillStyle = '#120e1c'; g.fillRect(0, 0, 256, 96);
    g.fillStyle = d.cor; g.fillRect(0, 0, 14, 96); g.fillRect(0, 88, 256, 8);
    g.fillStyle = '#f5f3ff'; g.font = '800 30px system-ui, sans-serif'; g.textBaseline = 'middle';
    const pal = d.nome.toUpperCase().split(' '); const l2 = pal.length > 2 ? [pal.slice(0, 2).join(' '), pal.slice(2).join(' ')] : pal.length === 2 ? pal : [pal[0]];
    if (l2.length === 1) g.fillText(l2[0], 26, 46, 220); else { g.fillText(l2[0], 26, 30, 220); g.fillStyle = d.cor; g.fillText(l2[1], 26, 64, 220); }
    P.tex.needsUpdate = true;
  });
}

export function desmonta() {
  if (!R) return;
  const r = R; R = null; r.vivo = false;
  r.renderer?.setAnimationLoop(null);
  r.ro?.disconnect(); r.timer?.dispose();
  r.scene?.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) for (const m of [].concat(o.material)) { m.map?.dispose(); m.dispose(); }
  });
  for (const p of r.gente) p.o.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.dispose(); });
  r.camada?.remove();
  if (r.renderer) { r.renderer.dispose(); r.renderer.forceContextLoss(); r.renderer.domElement.remove(); }
  r.dica?.remove();
}

export function clica(alvo) { if (R && R.opc.aoClicar) R.opc.aoClicar(alvo); }
// balão que sobe em cima de quem fez algo ("+2 Mira", "+R$ 312"). quem = apelido do jogador ou 'comodo:k'
export function balao(quem, txt, tipo = 'v') {
  if (!R || !R.pronto) return false;
  const r = R; let pos = null;
  if (quem.startsWith('comodo:')) { const m = r.mods[quem.slice(7)]; if (m) pos = new THREE.Vector3(m.g.position.x, 1.6, m.g.position.z); }
  else { const a = r.porNick[quem]; if (a) { pos = a.off.clone(); a.obj.localToWorld(pos); pos.y += 0.25; } }
  if (!pos) return false;
  const mesmo = r.baloes.filter(b => b.pos.distanceTo(pos) < 0.3).length;       // vários no mesmo lugar: empilha
  const el = document.createElement('span'); el.className = 'bal3d ' + tipo; el.textContent = txt; r.camada.appendChild(el);
  r.baloes.push({ el, pos, t0: r.t || 0, pilha: mesmo });
  while (r.baloes.length > 18) r.baloes.shift().el.remove();
  return true;
}
// a câmera vai até o cômodo de alguém (clique no painel do time)
export function focaPessoa(nick) {
  if (!R) return; const pe = (R.ultimo.gente || []).find(g => g.nick === nick);
  if (pe) focaEm(R, pe.ceo && /dorme|lesao/.test(pe.c) ? 'dono' : pe.k, 4);
}
export function foca(k) { if (R) focaEm(R, k, 4); }
// em qual cômodo/objeto cai um ponto da tela (pra soltar um jogador arrastado do painel)
export function alvoEm(x, y) { return R && R.acha ? R.acha({ clientX: x, clientY: y }) : null; }
export const montado = () => !!R;
export const casaMontada = () => R ? R.casa : null;
export const escritorioMontado = () => !!(R && R.escritorio);
// foto grande da cena (só pra conferir): {ang, raio, alt, alvo:[x,y,z]} opcionais; devolve dataURL
export function foto(w = 1280, h = 720, cam = {}) {
  if (!R || !R.pronto) return null;
  const r = R, c = r.camera, old = new THREE.Vector2(); r.renderer.getSize(old);
  const fa = cam.raio ? 1 : fatorAsp(r, w / h);
  const alvo = cam.alvo ? new THREE.Vector3(...cam.alvo) : r.base.alvo, ang = cam.ang ?? r.angBase, raio = (cam.raio ?? r.base.raio) * fa, alt = (cam.alt ?? r.base.alt) * fa;
  r.renderer.setSize(w, h, false); c.aspect = w / h; c.updateProjectionMatrix();
  c.position.set(alvo.x + Math.sin(ang) * raio, alt, alvo.z + Math.cos(ang) * raio); c.lookAt(alvo);
  for (const p of r.gente) if (p.o.parent) p.mixer.update(0.01);
  r.renderer.render(r.scene, c); const url = r.renderer.domElement.toDataURL('image/jpeg', 0.85);
  r.renderer.setSize(old.x, old.y, false); redimensiona(r); return url;
}
export const pessoasNaCena = () => !R ? 0 : R.gente.filter(p => p.o.parent).length + Object.values(R.mods).reduce((a, m) => a + m.vagas.filter(v => v.cob && v.cob.visible).length, 0);

// ---------------------------------------------------------------- módulo (cômodo)
function montaModulo(r, p) {
  const g = new THREE.Group(); g.position.set(p.x, 0, p.z); r.scene.add(g);
  if (r.casa !== 'quarto') { g.userData.alvo = 'comodo:' + p.k; r.alvos.push(g); }
  const m = r.mods[p.k] = { k: p.k, g, vagas: [], nivel: 0, porNivel: [] };
  m.matParede = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.matPiso = new THREE.MeshStandardMaterial({ roughness: 0.85, map: textura(r, PISO[p.k]) });
  const borda = new THREE.MeshStandardMaterial({ color: 0x0f0d15, roughness: 1 });
  const piso = new THREE.Mesh(new THREE.BoxGeometry(MOD, ESP, MOD), [borda, borda, m.matPiso, borda, borda, borda]);
  piso.position.set(0, -ESP / 2, 0); piso.receiveShadow = true; g.add(piso);
  const L = MOD, F = MOD;
  for (const lado of ['fundo', 'esq']) {
    const tipo = p[lado]; if (!tipo) continue;
    const h = tipo === 'alta' ? ALTA : BAIXA;
    const faces = tipo === 'alta'
      ? (lado === 'fundo' ? [borda, borda, borda, borda, m.matParede, borda] : [m.matParede, borda, borda, borda, borda, borda])
      : m.matParede;
    const w = lado === 'fundo' ? new THREE.Mesh(new THREE.BoxGeometry(L + ESP, h, ESP), faces) : new THREE.Mesh(new THREE.BoxGeometry(ESP, h, F), faces);
    if (lado === 'fundo') w.position.set(-ESP / 2, h / 2, -F / 2 - ESP / 2); else w.position.set(-L / 2 - ESP / 2, h / 2, 0);
    w.receiveShadow = true; w.castShadow = tipo === 'baixa'; g.add(w);
    if (tipo === 'baixa') {                         // tampo da divisória
      const tampo = new THREE.Mesh(lado === 'fundo' ? new THREE.BoxGeometry(L + ESP, 0.03, ESP + 0.02) : new THREE.BoxGeometry(ESP + 0.02, 0.03, F), borda);
      tampo.position.set(w.position.x, h + 0.015, w.position.z); g.add(tampo);
    } else {                                        // rodapé
      const rod = new THREE.MeshStandardMaterial({ color: 0x1b1824 });
      const b = lado === 'fundo' ? new THREE.Mesh(new THREE.BoxGeometry(L, 0.08, 0.02), rod) : new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, F), rod);
      b.position.set(lado === 'fundo' ? 0 : -L / 2 + 0.01, 0.04, lado === 'fundo' ? -F / 2 + 0.01 : 0); g.add(b);
    }
  }
  m.altaFundo = p.fundo === 'alta';
  if (p.k !== 'dono') {                             // fita de LED do nível 2 em todos os cômodos do apartamento
    const y = m.altaFundo ? 2.4 : BAIXA + 0.04;
    const led = new THREE.Mesh(new THREE.BoxGeometry(L - 0.2, 0.035, 0.03), new THREE.MeshBasicMaterial({ color: 0xb36bff }));
    led.position.set(0, y, -F / 2 + 0.03); g.add(led); m.porNivel.push([2, led]);
  }
  CONTEUDO[p.k](r, m);
  aplicaNivel(r, m, 1);
}

function aplicaNivel(r, m, n) {
  m.nivel = n;
  m.matParede.color.setHex(PAREDE[m.k][Math.min(3, Math.max(1, n)) - 1]);
  for (const [min, o] of m.porNivel) o.visible = n >= min;
  for (const [so, o] of (m.soNivel || [])) o.visible = n === so;
  for (const [ate, o] of (m.ateNivel || [])) o.visible = n <= ate;
  if (m.k === 'dono' && r.brilhoTela) r.brilhoTela.intensity = n === 1 ? 0.8 : 1.6;
}

function focaEm(r, k, seg) {
  const m = r.mods[k]; if (!m || r.casa === 'quarto' || !r.cam) return;
  r.foco = { alvo: new THREE.Vector3(m.g.position.x, 0.9, m.g.position.z), ate: (r.t || 0) + seg };
}

// ---------------------------------------------------------------- texturas do chão
function textura(r, tipo) {
  if (r.tex[tipo]) return r.tex[tipo];
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  if (tipo === 'madeira') {
    const tons = ['#8a6544', '#7d5b3c', '#946d49', '#82603f'];
    for (let i = 0; i < 8; i++) {
      g.fillStyle = tons[i % 4]; g.fillRect(0, i * 16, 128, 16);
      g.fillStyle = '#5e4330'; g.fillRect(0, i * 16 + 15, 128, 1); g.fillRect(((i * 37) % 112) + 8, i * 16, 1, 16);
    }
  } else if (tipo === 'azulejo') {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#d9d4c8' : '#c3bcae'; g.fillRect(i * 32, j * 32, 32, 32); }
    g.fillStyle = '#8f887a'; for (let i = 0; i <= 4; i++) { g.fillRect(i * 32, 0, 1, 128); g.fillRect(0, i * 32, 128, 1); }
  } else {                                          // carpete escuro
    g.fillStyle = '#2b2838'; g.fillRect(0, 0, 128, 128);
    let s = 7; for (let i = 0; i < 900; i++) { s = (s * 9301 + 49297) % 233280; const x = s % 128; s = (s * 9301 + 49297) % 233280; g.fillStyle = s % 2 ? '#34304a' : '#24212f'; g.fillRect(x, s % 128, 2, 2); }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.5, 2.5); return (r.tex[tipo] = t);
}

// ---------------------------------------------------------------- peças
function caixa(w, h, d, cor, x, y, z, pai, op = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: cor, roughness: op.rough ?? 0.8, ...(op.mat || {}) }));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; pai.add(m); return m;
}
function grupo(pai, x, z, rot = 0, prov = true) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; g.userData.provisorio = prov; pai.add(g); return g; }
function alvo(r, nome, g) { g.userData.alvo = nome; r.alvos.push(g); return g; }
function clonaGlb(gltf, esqueleto = false) {
  const o = esqueleto ? clonaEsqueleto(gltf.scene) : gltf.scene.clone(true);
  o.traverse(m => {                                 // material próprio: o destaque do mouse não pinta os outros cômodos
    if (!m.isMesh) return;
    m.material = Array.isArray(m.material) ? m.material.map(x => x.clone()) : m.material.clone();
    m.castShadow = m.receiveShadow = true;
  });
  return o;
}
// estação de PC (mesa + kit + cadeira aprovados). O boneco senta na origem olhando pra +z local.
function estacao(r, m, x, z, rot, op = {}) {
  const st = grupo(m.g, x, z, rot, false);
  const cad = clonaGlb(r.glb.cadeira); cad.scale.setScalar(ESC); cad.position.z = EST.cadeiraZ; st.add(cad);
  const mesa = clonaGlb(r.glb.mesa); mesa.scale.setScalar(ESC); mesa.position.z = EST.mesaZ; mesa.rotation.y = Math.PI; st.add(mesa);
  const kit = clonaGlb(r.glb.kit); kit.scale.setScalar(ESC); kit.position.set(0, 0.75 * ESC, EST.mesaZ); kit.rotation.y = Math.PI; st.add(kit);
  const vaga = { tipo: 'pc', obj: new THREE.Object3D(), soCeo: !!op.soCeo }; st.add(vaga.obj); m.vagas.push(vaga);
  return st;
}
const zContraFundo = () => -MOD / 2 + EST.mesaZ + EST.profMesa / 2 + 0.04;
// assento provisório na altura da cadeira aprovada; o boneco senta olhando pra +z local
function assento(m, x, z, rot, cor, op = {}) {
  const g = grupo(m.g, x, z, rot);
  if (!op.semBanco) {
    caixa(0.46, ASSENTO, 0.46, cor, 0, ASSENTO / 2, EST.cadeiraZ, g);
    if (op.encosto !== false) caixa(0.46, 0.5, 0.08, cor, 0, ASSENTO + 0.25, EST.cadeiraZ - 0.23, g);
  }
  const vaga = { tipo: op.tipo || 'sofa', semPc: true, obj: new THREE.Object3D() }; g.add(vaga.obj); m.vagas.push(vaga); return g;
}
// lugar de dormir: coberta na cor da camiseta + cabeça no travesseiro (aparece quando alguém dorme ali)
function lugarCama(m, pai, x, y, z, op = {}) {
  const cob = new THREE.Group(); cob.position.set(x, y, z); pai.add(cob); cob.visible = false;
  const mat = new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.9 });
  const corpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.95, 4, 10), mat); corpo.rotation.x = Math.PI / 2; corpo.scale.set(1.25, 1, 0.55);
  corpo.position.set(0, 0.1, 0.25); corpo.castShadow = true; cob.add(corpo);
  const pele = new THREE.MeshStandardMaterial({ color: PELES[0], roughness: 0.7 });
  const cab = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), pele); cab.position.set(0, 0.12, -0.55); cab.castShadow = true; cob.add(cab);
  const cabelo = new THREE.MeshStandardMaterial({ color: CABELOS[0], roughness: 0.8 });
  const tc = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), cabelo); tc.position.copy(cab.position); tc.rotation.x = -0.5; cob.add(tc);
  const vaga = { tipo: 'cama', cob, mat, pele, cabelo, soCeo: !!op.soCeo }; m.vagas.push(vaga); return vaga;
}

// ---------------------------------------------------------------- o que tem em cada cômodo
const CONTEUDO = {
  // Sala do CEO = o quarto da etapa A (cama, estante, porta, janela, pôster, mural, PC)
  dono(r, m) {
    const g = m.g, F = MOD, L = MOD;
    // nível 2+: fita de LED roxa atrás da mesa · nível 3: LED no alto das paredes + tapete
    const ledMesa = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.02), new THREE.MeshBasicMaterial({ color: 0xb36bff }));
    ledMesa.position.set(0.5, 0.95, -F / 2 + 0.02); g.add(ledMesa); m.porNivel.push([2, ledMesa]);
    const ledAlto = new THREE.Group(); g.add(ledAlto); m.porNivel.push([3, ledAlto]);
    const mv = new THREE.MeshBasicMaterial({ color: 0x22e07a });
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(L, 0.035, 0.03), mv); l1.position.set(0, ALTA - 0.12, -F / 2 + 0.03); ledAlto.add(l1);
    const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, F), mv); l2.position.set(-L / 2 + 0.03, ALTA - 0.12, 0); ledAlto.add(l2);
    const luz = new THREE.PointLight(0x5cff9e, 2, 5, 1.5); luz.position.set(-0.6, ALTA - 0.4, -0.9); ledAlto.add(luz);
    const tapete = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.015, 40), new THREE.MeshStandardMaterial({ color: 0x3b2463, roughness: 1 }));
    tapete.position.set(0.2, 0.008, 0.45); tapete.receiveShadow = true; g.add(tapete); m.porNivel.push([3, tapete]);
    // A.1 a A.5: modelos aprovados (tools3d/blender_quarto.py), já em tamanho final e virados certo
    const cama = alvo(r, 'cama', grupo(g, -L / 2 + 0.52, 0.55, 0, false));
    cama.add(clonaGlb(r.glb.cama));
    lugarCama(m, cama, 0, 0.52, 0, { soCeo: true });
    // estante: troféus aparecem conforme a ORG ganha (prateleiras em 0,45 e 0,88)
    const est = alvo(r, 'estante', grupo(g, -L / 2 + 0.22, -1.15, 0, false));
    est.add(clonaGlb(r.glb.estante));
    r.trofeus = [];
    [0xf2c94c, 0xa855f7, 0x22c55e, 0xd9d9e0, 0xf2c94c, 0xa855f7].forEach((c, i) => {
      const t = new THREE.Group();
      caixa(0.1, 0.04, 0.1, 0x2a2338, 0, 0.02, 0, t);
      caixa(0.05, 0.14, 0.05, c, 0, 0.11, 0, t, { rough: 0.3, mat: { metalness: 0.6 } });
      caixa(0.1, 0.05, 0.1, c, 0, 0.2, 0, t, { rough: 0.3, mat: { metalness: 0.6 } });
      t.position.set(0.02, i < 3 ? 0.4675 : 0.8975, -0.3 + (i % 3) * 0.3); t.visible = false; est.add(t); r.trofeus.push(t);
    });
    // porta na parede do fundo + brilho verde quando dá pra pagar a próxima casa
    const porta = alvo(r, 'porta', grupo(g, -0.95, -F / 2 + 0.03, 0, false));
    porta.add(clonaGlb(r.glb.porta));
    r.portaBrilho = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.56, 0.02), new THREE.MeshBasicMaterial({ color: 0x22e07a, transparent: true, opacity: 0.35 }));
    r.portaBrilho.position.set(0, 1.28, -0.01); r.portaBrilho.visible = false; porta.add(r.portaBrilho);
    // janela acima da cama (o vidro muda de dia pra noite)
    const jan = grupo(g, -L / 2 + 0.03, 0.55, 0, false); jan.position.y = 1.65;
    r.vidro = new THREE.MeshStandardMaterial({ color: 0xa8d4ff, emissive: 0x3a5a80, roughness: 0.2 });
    const janM = clonaGlb(r.glb.janela);
    janM.traverse(o => { if (o.isMesh && o.material.name === 'Janela_Vidro') { o.material = r.vidro; o.castShadow = false; } });
    jan.add(janM);
    // pôster acima da mesa
    const pos = grupo(g, 0.95, -F / 2 + 0.02, 0, false); pos.position.y = 1.95;
    pos.add(clonaGlb(r.glb.poster));
    // mural de cortiça (Agenda) na parede do lado, acima da estante
    const mur = alvo(r, 'quadro', grupo(g, -L / 2 + 0.03, -1.15)); mur.position.y = 1.95;
    caixa(0.04, 0.6, 0.85, 0xb98b5a, 0, 0, 0, mur);
    [[0xfde68a, -0.08, -0.2], [0xa5f3fc, 0.1, 0.05], [0xfbcfe8, -0.1, 0.25], [0xbbf7d0, 0.12, -0.25]].forEach(([c, y, z]) => caixa(0.01, 0.13, 0.13, c, 0.025, y, z, mur));
    // bagunça do nível 1: roupa no chão e latinha
    const bag = grupo(g, 0, 0); m.soNivel = [[1, bag]];
    caixa(0.4, 0.05, 0.3, 0x4b5563, -0.35, 0.025, 0.9, bag).rotation.y = 0.4;
    caixa(0.3, 0.04, 0.22, 0x9b2c2c, 0.6, 0.02, 1.1, bag).rotation.y = -0.7;
    const lata = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0x22c55e, metalness: 0.6, roughness: 0.3 }));
    lata.position.set(1.05, 0.06, -0.2); bag.add(lata);
    // PC do CEO (modelos aprovados)
    const st = alvo(r, 'pc', estacao(r, m, 0.5, zContraFundo(), Math.PI, { soCeo: true }));
    r.brilhoTela = new THREE.PointLight(0x9b6cff, 1.2, 2.5, 2); r.brilhoTela.position.set(0.5, 1.35, st.position.z - 0.55); g.add(r.brilhoTela);
  },

  // Quartos: 2 beliches (4 lugares de dormir) + guarda-roupa
  quartos(r, m) {
    for (const x of MOD >= 5.2 ? [-1.6, -0.4, 0.8] : [-1.15, 0.05]) {
      const b = grupo(m.g, x, -MOD / 2 + 1.12);
      const mad = 0x6b4a30;
      for (const [px, pz] of [[-0.5, -1.05], [0.5, -1.05], [-0.5, 1.05], [0.5, 1.05]]) caixa(0.07, 2.0, 0.07, mad, px, 1.0, pz, b);
      for (const y of [0.3, 1.4]) { caixa(1.06, 0.1, 2.16, mad, 0, y, 0, b); caixa(0.96, 0.16, 2.06, 0xeeeef2, 0, y + 0.13, 0, b); caixa(0.6, 0.1, 0.3, 0xf6f6fa, 0, y + 0.26, -0.82, b); }
      caixa(1.06, 0.25, 0.05, mad, 0, 1.75, -1.07, b); caixa(0.05, 0.25, 1.4, mad, 0.52, 1.75, 0.2, b);  // grade de cima
      for (let i = 0; i < 4; i++) caixa(0.04, 0.04, 0.3, 0x8a6a48, 0.56, 0.5 + i * 0.32, 0.75, b);      // escadinha
      lugarCama(m, b, 0, 0.42, 0); lugarCama(m, b, 0, 1.52, 0);
    }
    caixa(0.9, 2.1, 0.55, 0x8c6b4b, Math.max(1.3, MOD / 2 - 0.55), 1.05, -MOD / 2 + 0.3, grupo(m.g, 0, 0));  // guarda-roupa
    const chao = grupo(m.g, 0, 0); (m.ateNivel ??= []).push([2, chao]);
    for (const x of [-0.9, 0.9]) {                                                                       // colchões no chão (até o nível 2)
      const c = grupo(chao, x, MOD / 2 - 1.05, Math.PI / 2);
      caixa(0.8, 0.14, 1.65, 0xd9d4e8, 0, 0.07, 0, c); caixa(0.5, 0.08, 0.28, 0xf6f6fa, 0, 0.18, -0.6, c);
      lugarCama(m, c, 0, 0.12, 0).max = 2;
    }
    nivel3(m, g3 => {                                                                    // Quarto individual: divisórias + criado-mudo com abajur
      for (const x of (MOD >= 5.2 ? [-1.0, 0.2, 1.4] : [-0.55, 0.65])) caixa(0.06, 1.2, 2.2, 0x3b4766, x, 0.6, -MOD / 2 + 1.12, g3);
      for (const x of (MOD >= 5.2 ? [-1.6, -0.4, 0.8] : [-1.15, 0.05])) {
        caixa(0.32, 0.45, 0.32, 0x6b4a30, x + 0.36, 0.225, -MOD / 2 + 2.45, g3);
        caixa(0.12, 0.2, 0.12, 0xfff1c2, x + 0.36, 0.56, -MOD / 2 + 2.45, g3, { mat: { emissive: 0xffd27a, emissiveIntensity: 0.8 } });
      }
    });
    const tap = caixa(1.6, 0.015, 1.0, 0x3b4766, -0.55, 0.008, 1.1, grupo(m.g, 0, 0)); m.porNivel.push([2, tap]);
  },

  // Estúdio de live: 2 PCs de live + ring lights + placa de neon + roteador (Internet)
  estudio(r, m) {
    for (const x of [-Math.max(0.86, MOD / 2 - 1.0), Math.max(0.86, MOD / 2 - 1.0)]) {
      estacao(r, m, x, zContraFundo(), Math.PI);
      const rl = grupo(m.g, x, -MOD / 2 + 0.06); rl.position.y = 1.85;
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 10, 32), new THREE.MeshBasicMaterial({ color: 0xfff6e0 })); rl.add(aro);
    }
    const neon = grupo(m.g, 0, -MOD / 2 + 0.05); neon.position.y = 2.45;
    const cvn = document.createElement('canvas'); cvn.width = 128; cvn.height = 40; const c = cvn.getContext('2d');
    c.fillStyle = '#14111c'; c.fillRect(0, 0, 128, 40); c.font = '700 26px Chakra Petch, sans-serif'; c.textAlign = 'center';
    c.fillStyle = '#22e07a'; c.fillText('AO VIVO', 64, 29);
    const tn = new THREE.CanvasTexture(cvn); tn.colorSpace = THREE.SRGBColorSpace;
    neon.add(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.34), new THREE.MeshBasicMaterial({ map: tn })));
    const pn = new THREE.PointLight(0x22e07a, 1.2, 3.5, 2); pn.position.set(0, 2.2, -1.2); m.g.add(pn); m.porNivel.push([2, pn]);
    nivel3(m, g3 => {                                                                    // Estúdio com luz: 2 softboxes + LED
      for (const x of [-MOD / 2 + 0.45, MOD / 2 - 0.45]) {
        caixa(0.04, 1.6, 0.04, 0x222222, x, 0.8, -0.2, g3);
        caixa(0.55, 0.45, 0.25, 0xfafafa, x, 1.75, -0.2, g3, { mat: { emissive: 0xfff4d6, emissiveIntensity: 0.9 } });
      }
      ledAlto(m, g3, 0xb36bff);
    });
    // roteador = Internet
    const rot = alvo(r, 'comodo:internet', grupo(m.g, 1.45, -MOD / 2 + 0.12)); rot.position.y = 2.1;
    caixa(0.34, 0.07, 0.2, 0x1f1c2a, 0, 0, 0, rot);
    for (const x of [-0.12, 0.12]) caixa(0.025, 0.22, 0.025, 0x1f1c2a, x, 0.14, -0.05, rot);
    caixa(0.03, 0.02, 0.01, 0x22e07a, 0.1, 0.01, 0.105, rot, { mat: { emissive: 0x22e07a } });
    for (const [x, z, rot] of [[-1.2, 0.75, 0.5], [-0.4, 1.15, 0.2], [0.4, 1.15, -0.2], [1.2, 0.75, -0.5]])  // poltronas: live pelo celular
      assento(m, x, z, rot, 0x4b3a6e, { tipo: 'pc' });
  },

  // Escritório das divisões (fase 5): 4 PCs, banco de espera e uma placa por divisão aberta na parede do fundo
  escritorio(r, m) {
    const z1 = zContraFundo() + 0.35;
    const cx = Math.max(0.86, MOD / 2 - 1.0), passo = MOD > 4 ? 2.0 : 1.78;
    for (const z of [z1, z1 + passo]) for (const x of [-cx, cx]) estacao(r, m, x, z, Math.PI);
    for (const x of [-cx, cx]) assento(m, x, MOD / 2 - 0.12, Math.PI, 0x3a3546, { tipo: 'sofa', encosto: false });
    m.placas = [];
    for (let i = 0; i < 5; i++) {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96;
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      const pl = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.29, 0.03), [mat, mat, mat, mat, mat, mat]);
      pl.position.set(-MOD / 2 + 0.55 + i * ((MOD - 1.1) / 4), 2.05, -MOD / 2 + 0.03); pl.visible = false; m.g.add(pl);
      m.placas.push({ pl, cv, tex, chave: '' });
    }
    const luz = new THREE.PointLight(0xc084fc, 1.0, 4.5, 2); luz.position.set(0, 2.2, 0.3); m.g.add(luz);
  },
  // Sala de treino: 4 PCs em 2 fileiras + ar-condicionado e quadro tático quando comprados (aprovados)
  treino(r, m) {
    const z1 = zContraFundo();
    const cx = Math.max(0.86, MOD / 2 - 1.0), passo = MOD > 4 ? 2.0 : 1.78;  // cômodo maior: estações mais espaçadas
    const filas = MOD >= 5.2 ? [z1, z1 + passo, z1 + 2 * passo] : [z1, z1 + passo];
    for (const z of filas) for (const x of [-cx, cx]) estacao(r, m, x, z, Math.PI);
    if (filas.length < 3) for (const x of [-cx, cx]) assento(m, x, MOD / 2 - 0.12, Math.PI, 0x3a3546, { tipo: 'pc', encosto: false }); // banco: espera a vez
    nivel3(m, g3 => {                                                                    // Setup pro: telão no fundo + LED verde no alto
      caixa(2.2, 1.0, 0.06, 0x0b0b12, 0, 2.1, -MOD / 2 + 0.06, g3, { mat: { emissive: 0x1d3b8f, emissiveIntensity: 0.6 } });
      ledAlto(m, g3, 0x22e07a);
    });
    const ar = r.decoAr = clonaGlb(r.glb.ar); ar.scale.setScalar(ESC); ar.rotation.y = Math.PI / 2; ar.position.set(-MOD / 2, 2.35, -0.2); m.g.add(ar); ar.visible = false;
    const qd = r.decoQuadro = clonaGlb(r.glb.quadro); qd.scale.setScalar(ESC); qd.rotation.y = -Math.PI / 4; qd.position.set(1.35, 0.28 * ESC, 1.3); m.g.add(qd); qd.visible = false;
    const luz = new THREE.PointLight(0x7aa2ff, 1.0, 4, 2); luz.position.set(0, 2.2, 0); m.g.add(luz); m.porNivel.push([2, luz]);
  },

  // Cozinha: bancada, geladeira, mesa com 4 lugares
  cozinha(r, m) {
    const g = grupo(m.g, 0, 0);
    caixa(2.5, 0.9, 0.62, 0xe9e4da, -0.45, 0.45, -MOD / 2 + 0.33, g);
    caixa(2.52, 0.04, 0.64, 0x3a3546, -0.45, 0.92, -MOD / 2 + 0.33, g);
    caixa(0.5, 0.02, 0.4, 0x9ca3af, -1.1, 0.95, -MOD / 2 + 0.33, g, { rough: 0.2, mat: { metalness: 0.8 } }); // pia
    for (const x of [0.1, 0.4]) caixa(0.22, 0.02, 0.22, 0x111111, x, 0.95, -MOD / 2 + 0.33, g);        // fogão
    caixa(0.75, 1.85, 0.7, 0xf4f4f6, 1.35, 0.925, -MOD / 2 + 0.37, g, { rough: 0.4 });                   // geladeira
    const mz = 0.45;
    caixa(1.3, 0.05, 0.85, 0x8a6544, 0, 0.88, mz, g);
    for (const [x, z] of [[-0.55, -0.32], [0.55, -0.32], [-0.55, 0.32], [0.55, 0.32]]) caixa(0.05, 0.86, 0.05, 0x5e4330, x, 0.43, mz + z, g);
    for (const x of [-0.35, 0.35]) { assento(m, x, mz - 0.75, 0, 0x7c5a3a); assento(m, x, mz + 0.75, Math.PI, 0x7c5a3a); }
    const fr = grupo(m.g, 0, 0); m.porNivel.push([2, fr]);                                              // fruteira (nível 2)
    caixa(0.3, 0.08, 0.3, 0xd9d4c8, 0, 0.95, mz, fr);
    for (const [c, x] of [[0xef4444, -0.06], [0xf59e0b, 0.06], [0x22c55e, 0]]) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: c })); f.position.set(x, 1.02, mz + (x ? 0 : 0.06)); fr.add(f); }
    nivel3(m, g3 => {                                                                    // Cozinheira: ilha com banquetas e luminárias
      caixa(1.6, 0.9, 0.6, 0x3a3546, 0, 0.45, MOD / 2 - 0.75, g3); caixa(1.7, 0.04, 0.7, 0xe9e4da, 0, 0.92, MOD / 2 - 0.75, g3);
      for (const x of [-0.5, 0, 0.5]) caixa(0.14, 0.14, 0.14, 0xfff1c2, x, 2.3, mz, g3, { mat: { emissive: 0xffd27a, emissiveIntensity: 1 } });
    });
  },

  // (nível 3 da cozinha e piscina do lazer vêm em extras3())
  // Lazer: sofá de 3 lugares de frente pra câmera, TV e 2 pufes
  lazer(r, m) {
    const sz = -MOD / 2 + 0.55, cor = 0x5b4a8a;
    const sofa = grupo(m.g, 0, sz);
    caixa(2.2, ASSENTO - 0.1, 0.75, cor, 0, (ASSENTO - 0.1) / 2, EST.cadeiraZ, sofa);
    caixa(2.2, 0.55, 0.2, cor, 0, ASSENTO + 0.17, EST.cadeiraZ - 0.3, sofa);
    for (const x of [-1.15, 1.15]) caixa(0.16, 0.7, 0.75, cor, x, 0.35, EST.cadeiraZ, sofa);
    for (const x of [-0.7, 0, 0.7]) assento(m, x, sz, 0, cor, { semBanco: true });
    const mc = grupo(m.g, 0, 0.35); caixa(1.0, 0.4, 0.55, 0x3a3546, 0, 0.2, 0, mc);                      // mesinha
    const tv = grupo(m.g, 0, 1.5, Math.PI);
    caixa(1.4, 0.5, 0.4, 0x2a2338, 0, 0.25, 0, tv); caixa(1.3, 0.75, 0.06, 0x111111, 0, 0.95, 0.05, tv);
    const vg = grupo(m.g, 0, 1.5, Math.PI); m.porNivel.push([2, vg]); caixa(0.3, 0.06, 0.2, 0xf4f4f6, 0.4, 0.53, 0, vg); // videogame (nível 2)
    for (const [x, rot] of [[-1.35, Math.PI / 2], [1.35, -Math.PI / 2]]) {
      assento(m, x, 0.35, rot, 0x22c55e, { encosto: false });
    }
    const tap = caixa(2.4, 0.015, 1.6, 0x3b2463, 0, 0.008, 0.3, grupo(m.g, 0, 0)); m.porNivel.push([2, tap]);
    if (r.quintal) nivel3(m, g3 => {                                                     // Piscina: no quintal, na frente da sala
      const pz = MOD / 2 + 1.9;
      caixa(3.0, 0.12, 2.0, 0xe5e7eb, 0, -0.06, pz, g3);
      const agua = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.05, 1.6), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, emissive: 0x0c4a6e, emissiveIntensity: 0.5 }));
      agua.position.set(0, 0.02, pz); g3.add(agua);
      for (const x of [-1.9, 1.9]) {
        const sp = grupo(g3, x, pz, x < 0 ? Math.PI / 2 : -Math.PI / 2);
        caixa(0.6, 0.25, 1.5, 0xfafafa, 0, 0.125, 0, sp);
        const vg = { tipo: 'sofa', semPc: true, obj: new THREE.Object3D(), min: 3 }; vg.obj.position.set(0, 0, 0.1); sp.add(vg.obj); m.vagas.push(vg);
      }
    });
  },

  // Gamehouse: recepção com o nome da ORG na parede (clique = troféus)
  recepcao(r, m) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: tex }));
    ban.position.set(0, 2.1, -MOD / 2 + 0.03); m.g.add(ban); r.banner = { cv, tex, chave: '' };
    const g = grupo(m.g, 0, 0);
    caixa(2.0, 1.0, 0.6, 0x1f1a2e, 0, 0.5, -0.6, g); caixa(2.1, 0.05, 0.7, 0xb36bff, 0, 1.02, -0.6, g, { mat: { emissive: 0x7c3aed, emissiveIntensity: 0.5 } });
    for (const [x, z] of [[-MOD / 2 + 0.5, -MOD / 2 + 0.5], [MOD / 2 - 0.5, -MOD / 2 + 0.5]]) {       // vasos
      caixa(0.4, 0.45, 0.4, 0x6b4a30, x, 0.225, z, g);
      const pl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), new THREE.MeshStandardMaterial({ color: 0x3f8f46, flatShading: true })); pl.position.set(x, 0.8, z); pl.castShadow = true; g.add(pl);
    }
    for (const x of [-0.9, 0, 0.9]) assento(m, x, MOD / 2 - 0.7, Math.PI, 0x5b4a8a);                    // sofá de espera
    const ped = grupo(m.g, -MOD / 2 + 0.6, 0.9); caixa(0.5, 0.9, 0.5, 0x2a2338, 0, 0.45, 0, ped);       // pedestal com taça
    caixa(0.12, 0.3, 0.12, 0xf2c94c, 0, 1.05, 0, ped, { rough: 0.3, mat: { metalness: 0.6 } }); caixa(0.26, 0.12, 0.26, 0xf2c94c, 0, 1.25, 0, ped, { rough: 0.3, mat: { metalness: 0.6 } });
  },

  // Gamehouse: academia (o pessoal de folga às vezes vem pra cá)
  academia(r, m) {
    const g = grupo(m.g, 0, 0);
    caixa(MOD - 0.4, 1.6, 0.03, 0x9fb6c9, 0, 1.2, -MOD / 2 + 0.02, g, { rough: 0.1, mat: { metalness: 0.7 } });      // espelho
    for (const x of [-1.3, 0, 1.3]) {                                                                   // esteiras
      const e = grupo(m.g, x, -MOD / 2 + 1.1);
      caixa(0.7, 0.18, 1.6, 0x1f1f27, 0, 0.09, 0, e); caixa(0.6, 0.02, 1.4, 0x111111, 0, 0.19, 0, e);
      for (const sx of [-0.32, 0.32]) caixa(0.05, 1.1, 0.05, 0x9ca3af, sx, 0.6, -0.7, e);
      caixa(0.7, 0.08, 0.25, 0x1f1f27, 0, 1.15, -0.7, e);
    }
    for (const x of [-1.2, 1.2]) {                                                                      // bancos de supino (lugar de sentar)
      assento(m, x, MOD / 2 - 1.2, Math.PI, 0x374151, { encosto: false });
      caixa(1.4, 0.04, 0.04, 0x9ca3af, x, 1.0, MOD / 2 - 1.55, g); for (const d of [-0.65, 0.65]) caixa(0.08, 0.3, 0.3, 0x111111, x + d, 1.0, MOD / 2 - 1.55, g);
    }
    caixa(1.2, 0.8, 0.35, 0x2a2338, MOD / 2 - 0.5, 0.4, 0.2, grupo(m.g, 0, 0, Math.PI / 2));          // suporte de halteres
  },
};
// grupo que só aparece no nível 3 (casas grandes)
function nivel3(m, fn) { const g3 = new THREE.Group(); m.g.add(g3); m.porNivel.push([3, g3]); fn(g3); }
function ledAlto(m, pai, cor) {
  const mv = new THREE.MeshBasicMaterial({ color: cor }), y = m.altaFundo ? ALTA - 0.12 : BAIXA + 0.09;
  const l = new THREE.Mesh(new THREE.BoxGeometry(MOD - 0.1, 0.035, 0.03), mv); l.position.set(0, y, -MOD / 2 + 0.03); pai.add(l);
}
function desenhaBanner(r, org) {
  const B = r.banner; if (!B || !org) return; const chave = org.nome + org.cor; if (B.chave === chave) return; B.chave = chave;
  const g = B.cv.getContext('2d'); g.fillStyle = '#0e0a18'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = org.cor || '#7c3aed'; g.fillRect(0, 116, 512, 12); g.fillRect(0, 0, 18, 128);
  g.fillStyle = '#f5f3ff'; g.font = '800 64px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText((org.nome || 'ORG').toUpperCase(), 262, 62, 470); B.tex.needsUpdate = true;
}

// ---------------------------------------------------------------- o time (corpo do CEO, DESIGN-QUARTO 4.4)
function pessoa(r) {
  const o = clonaGlb(r.glb.ceo, true);
  const p = { o, mats: {}, base: {}, ossos: {}, mexidos: new Set(), mixer: new THREE.AnimationMixer(o), fase: r.gente.length * 1.7 };
  o.traverse(x => {
    if (x.isBone) p.ossos[x.name] = x;
    if (x.isMesh) { x.raycast = () => {}; for (const m of [].concat(x.material)) if (m.name.startsWith('CEO_')) { p.mats[m.name.slice(4)] = m; p.base[m.name.slice(4)] = m.color.getHex(); } }
  });
  const sent = r.glb.ceo.animations.find(c => c.name === 'Sentado'); if (sent) { p.aSent = p.mixer.clipAction(sent); p.aSent.play(); }
  const par = r.glb.ceo.animations.find(c => c.name === 'Parado'); if (par) p.aPar = p.mixer.clipAction(par);
  r.gente.push(p); return p;
}
const corDe = s => new THREE.Color(s || '#7c3aed').getHex();
function pinta(p, pe, e) {
  for (const k in p.base) p.mats[k].color.setHex(p.base[k]);
  if (pe.ceo) { if (e.corCamiseta) p.mats.Camiseta?.color.set(e.corCamiseta); return; }
  const l = Math.abs(pe.look | 0);
  p.mats.Camiseta?.color.setHex(corDe(pe.cor || e.corOrg));
  p.mats.Pele?.color.setHex(PELES[l % PELES.length]);
  p.mats.Cabelo?.color.setHex(CABELOS[(l * 3 + 1) % CABELOS.length]);
  p.mats.Calca?.color.setHex(0x2b2838);
}
const vagaVale = (m, v) => (!v.min || m.nivel >= v.min) && (!v.max || m.nivel <= v.max);   // vaga de móvel que só existe em certo nível
// cada um vai pro lugar do que está fazendo: PC (joga/live), assento (folga) ou cama (dorme/lesão)
function poeGente(r, gente, e) {
  const chave = JSON.stringify([gente, e.corOrg, e.corCamiseta]); if (chave === r.chaveGente) return; r.chaveGente = chave;
  const antes = {};                                   // FASE 4: onde cada um estava, pra andar até o lugar novo
  for (const nick in r.porNick) { const a = r.porNick[nick]; if (a && a.obj && a.obj.parent && a.obj.visible !== false) antes[nick] = a.obj.getWorldPosition(new THREE.Vector3()); }
  for (const m of Object.values(r.mods)) for (const v of m.vagas) { v.ocupada = false; if (v.cob) v.cob.visible = false; }
  for (const p of r.gente) { p.o.removeFromParent(); p.digita = false; paraDeAndar(p); }
  r.porNick = {};
  let usados = 0;
  for (const pe of gente) {
    const tipo = /dorme|lesao/.test(pe.c) ? 'cama' : /joga|live/.test(pe.c) ? 'pc' : 'sofa';
    let m = r.mods[pe.k];
    if (pe.ceo && (tipo === 'cama' || pe.k === 'dono' || !m)) m = r.mods.dono;
    if (!m) continue;
    const v = m.vagas.find(v => v.tipo === tipo && !v.ocupada && vagaVale(m, v) && (pe.ceo ? true : !v.soCeo) && (!pe.ceo || m.k !== 'dono' || v.soCeo))
      || (pe.ceo && m.vagas.find(v => v.soCeo && !v.ocupada && v.tipo === 'pc'));
    if (!v) continue;
    v.ocupada = true;
    if (pe.nick) r.porNick[pe.nick] = v.tipo === 'cama' ? { obj: v.cob, off: new THREE.Vector3(0, 0.45, -0.55) } : null;
    if (v.tipo === 'cama') {
      const l = Math.abs(pe.look | 0);
      v.mat.color.set(pe.ceo ? (e.corCamiseta || '#7c3aed') : (e.corOrg || '#7c3aed'));
      v.pele.color.setHex(pe.ceo ? (r.gente[0]?.base.Pele ?? PELES[0]) : PELES[l % PELES.length]);
      v.cabelo.color.setHex(pe.ceo ? (r.gente[0]?.base.Cabelo ?? CABELOS[0]) : CABELOS[(l * 3 + 1) % CABELOS.length]);
      v.cob.visible = true; continue;
    }
    if (usados >= MAX_GENTE) continue;
    const p = r.gente[usados] || pessoa(r); usados++;
    pinta(p, pe, e); p.digita = v.tipo === 'pc' && !v.semPc; v.obj.add(p.o); p.o.position.set(0, 0, 0); p.o.rotation.set(0, 0, 0);
    p.nick = pe.nick; p.c = pe.c; p.vaga = v; p.mod = m; p.div = !!pe.div;
    if (pe.nick) r.porNick[pe.nick] = { obj: p.o, off: new THREE.Vector3(0, 1.5, 0) };
    if (pe.nick && antes[pe.nick] && r.pronto) andaAte(r, p, antes[pe.nick]);
  }
  marcas(r, gente);
}

// ---------------------------------------------------------------- FASE 4: andar, passear e reagir
const VEL_ANDA = 1.7;
function modDoPonto(r, w) { for (const m of Object.values(r.mods)) { const g = m.g.position; if (Math.abs(w.x - g.x) <= MOD / 2 && Math.abs(w.z - g.z) <= MOD / 2) return m; } return null; }
// o boneco continua preso na vaga nova; a posição local é que vai do ponto antigo até zero (escala e giro da vaga ficam certos)
function andaAte(r, p, de) {
  const ate = p.vaga.obj.getWorldPosition(new THREE.Vector3()); if (de.distanceTo(ate) < 0.6) return;
  const ma = modDoPonto(r, de), mb = p.mod; const pts = [de.clone().setY(0)];
  if (ma && ma !== mb) { pts.push(new THREE.Vector3(ma.g.position.x, 0, ma.g.position.z)); pts.push(new THREE.Vector3(mb.g.position.x, 0, mb.g.position.z)); }
  else if (ma) pts.push(new THREE.Vector3((de.x + ate.x) / 2, 0, (de.z + ate.z) / 2));
  pts.push(ate.clone().setY(0));
  p.anda = { pts, i: 0, u: 0 };
  if (p.aSent) p.aSent.stop(); if (p.aPar) p.aPar.play();
  posAnda(p);
}
function paraDeAndar(p) { if (!p.anda) return; p.anda = null; if (p.aPar) p.aPar.stop(); if (p.aSent) p.aSent.play(); p.o.position.set(0, 0, 0); p.o.rotation.set(0, 0, 0); }
const _w = new THREE.Vector3(), _w2 = new THREE.Vector3();
function posAnda(p) {
  const A = p.anda, a = A.pts[A.i], b = A.pts[A.i + 1];
  _w.copy(a).lerp(b, A.u); const pai = p.o.parent; if (!pai) return;
  const loc = pai.worldToLocal(_w.clone()); p.o.position.copy(loc);
  // vira pra onde anda (no espaço da vaga)
  const fim = pai.worldToLocal(_w2.copy(b)); const dx = fim.x - loc.x, dz = fim.z - loc.z;
  if (dx * dx + dz * dz > 1e-5) p.o.rotation.set(0, Math.atan2(dx, dz), 0);
}
function passoAnda(p, dt, t) {
  const A = p.anda; let resta = VEL_ANDA * dt;
  while (resta > 0 && A.i < A.pts.length - 1) {
    const seg = A.pts[A.i].distanceTo(A.pts[A.i + 1]) || 0.001; const falta = (1 - A.u) * seg;
    if (resta >= falta) { resta -= falta; A.i++; A.u = 0; } else { A.u += resta / seg; resta = 0; }
  }
  if (A.i >= A.pts.length - 1) { paraDeAndar(p); return; }
  posAnda(p);
  const f = Math.sin(t * 9 + p.fase);                                                // passo: pernas e braços balançam
  mexe(p, 'L_Thigh', f * 0.45, 0, 0); mexe(p, 'R_Thigh', -f * 0.45, 0, 0);
  mexe(p, 'L_Upperarm', 0, -f * 0.3, 0); mexe(p, 'R_Upperarm', 0, -f * 0.3, 0);
  p.o.position.y += Math.abs(f) * 0.03;
}
// quem está de folga às vezes troca de lugar (sala, cozinha)
function passeia(r) {
  const livres = r.gente.filter(p => p.o.parent && !p.anda && !p.div && /anda/.test(p.c || '') && !/dono/.test(p.c || ''));
  if (!livres.length) return; const p = livres[Math.floor(Math.random() * livres.length)];
  const ops = []; for (const k of ['lazer', 'cozinha', 'academia', 'recepcao']) { const m = r.mods[k]; if (m) for (const v of m.vagas) if (v.tipo === 'sofa' && !v.ocupada && vagaVale(m, v)) ops.push([m, v]); }
  if (!ops.length) return; const [m, v] = ops[Math.floor(Math.random() * ops.length)];
  const de = p.o.getWorldPosition(new THREE.Vector3()); p.vaga.ocupada = false; v.ocupada = true; p.vaga = v; p.mod = m;
  v.obj.add(p.o); andaAte(r, p, de);
}
export function reage(nick, tipo) { if (!R) return; const p = R.gente.find(x => x.nick === nick && x.o.parent); if (p) p.reage = { tipo, t0: R.t }; }
function passoReage(p, t) {
  const g = p.reage, u = t - g.t0;
  if (g.tipo === 'comemora') { if (u > 1.8) { p.reage = null; return; } const s = Math.abs(Math.sin(u * 7)); if (!p.anda) p.o.position.y = s * 0.16; mexe(p, 'L_Upperarm', 0, 0, -1.1 * Math.min(1, u * 4)); mexe(p, 'R_Upperarm', 0, 0, 1.1 * Math.min(1, u * 4)); }
  else { if (u > 2.6) { p.reage = null; return; } mexe(p, 'Spine02', 0.32 * Math.min(1, u * 3, (2.6 - u) * 3), 0, 0); }
}

// ---------------------------------------------------------------- camada por cima: humor (losango), CEO e balões
const HUM = { v: '#22c55e', a: '#fbbf24', r: '#ef4444' };
function marcas(r, gente) {
  const vivos = new Set();
  for (const pe of gente) {
    if (!pe.nick || !r.porNick[pe.nick] || pe.div) continue;
    vivos.add(pe.nick);
    let el = r.marcas.get(pe.nick);
    if (!el) { el = document.createElement('span'); r.camada.appendChild(el); r.marcas.set(pe.nick, el); }
    el.className = pe.ceo ? 'mk3d ceo' : 'mk3d';
    if (pe.ceo) el.textContent = 'CEO'; else { el.textContent = ''; el.style.background = HUM[pe.hum] || HUM.v; }
    el.title = pe.nick;
  }
  for (const [n, el] of r.marcas) if (!vivos.has(n)) { el.remove(); r.marcas.delete(n); }
}
const _v = new THREE.Vector3();
function tela(r, v) {                                  // posição no mundo -> pixel dentro da cena
  v.project(r.camera);
  const c = r.renderer.domElement; return [(v.x + 1) / 2 * c.clientWidth, (1 - v.y) / 2 * c.clientHeight, v.z < 1];
}
function desenhaCamada(r, t) {
  for (const [n, el] of r.marcas) {
    const a = r.porNick[n]; if (!a || !a.obj.parent || !a.obj.visible) { el.style.display = 'none'; continue; }
    _v.copy(a.off); a.obj.localToWorld(_v); const [x, y, ok] = tela(r, _v);
    el.style.display = ok ? '' : 'none'; el.style.transform = `translate(${x}px,${y}px)`;
  }
  for (let i = r.baloes.length - 1; i >= 0; i--) {
    const b = r.baloes[i], idade = t - b.t0;
    if (idade > 3.2) { b.el.remove(); r.baloes.splice(i, 1); continue; }
    _v.copy(b.pos); const [x, y, ok] = tela(r, _v);
    b.el.style.display = ok ? '' : 'none';
    b.el.style.transform = `translate(${x}px,${y - idade * 18 - b.pilha * 22}px)`;
    b.el.style.opacity = idade < 2.2 ? 1 : Math.max(0, 1 - (idade - 2.2));
  }
}

// ---------------------------------------------------------------- mexidinha (desfaz antes do mixer: senão soma e gira)
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
function desmexe(p) { for (const o of p.mexidos) { o.quaternion.multiply(o.userData.mexida.clone().invert()); o.userData.mexida.identity(); } }
function mexe(p, nome, x, y, z) {
  const o = p.ossos[nome]; if (!o) return;
  _q.setFromEuler(_e.set(x, y, z)); o.quaternion.multiply(_q);
  (o.userData.mexida ??= new THREE.Quaternion()).copy(_q); p.mexidos.add(o);
}

// ---------------------------------------------------------------- destaque e etiqueta do que está sob o mouse
function pintaGrupo(r, g, on) {
  g.traverse(m => {
    if (!m.isMesh) return;
    for (const mt of [].concat(m.material)) if (mt.emissive && mt !== r.vidro) {
      if (mt.userData.base == null) mt.userData.base = mt.emissive.getHex();
      mt.emissive.setHex(on ? 0x2a1650 : mt.userData.base);
    }
  });
}
function marca(r, nome, e) {
  if (r.hover !== nome) {
    for (const g of r.alvos) pintaGrupo(r, g, false);
    const g = r.alvos.find(g => g.userData.alvo === nome); if (g) pintaGrupo(r, g, true);
    r.hover = nome; r.renderer.domElement.style.cursor = nome ? 'pointer' : 'grab';
  }
  const txt = !nome ? '' : NOMES[nome] || (nome.startsWith('comodo:') ? (r.nomes[nome.slice(7)] || nome.slice(7)) : nome);
  r.dica.textContent = txt; r.dica.style.opacity = nome ? 1 : 0;
  if (nome && e) { const b = r.el.getBoundingClientRect(); r.dica.style.left = (e.clientX - b.left + 14) + 'px'; r.dica.style.top = (e.clientY - b.top + 10) + 'px'; }
}

function redimensiona(r) {
  const w = r.el.clientWidth || 600, alto = r.el.dataset.alto === '1' ? r.el.clientHeight : 0, h = alto > 200 ? alto : Math.round(w * 0.56);
  r.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  r.renderer.setSize(w, h, false);
  r.renderer.domElement.style.width = '100%'; r.renderer.domElement.style.height = h + 'px';
  r.camera.aspect = w / h; r.camera.updateProjectionMatrix();
  r.fatorAsp = fatorAsp(r, w / h);
}
const fatorAsp = (r, asp) => r.casa === 'quarto' ? 1 : Math.min(1.7, Math.max(0.8, 1.8 / asp));
