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
  if (navigator.deviceMemory && navigator.deviceMemory < 4) return false;      // celular fraco fica no 2D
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
  const gc = await Promise.all(PECAS_CASA.map(n => carrega('casa/' + n + '.glb')));   // peças das casas grandes (fichas D.1 a D.13)
  if (!r.vivo) return;
  r.glbCasa = Object.fromEntries(PECAS_CASA.map((n, i) => [n, gc[i]]));
  const gk = await Promise.all(PECAS_CABECA.map(n => carrega('cabeca/' + n + '.glb')));  // chapéus, capuzes e orelhas das estrelas
  if (!r.vivo) return;
  r.glbCab = Object.fromEntries(PECAS_CABECA.map((n, i) => [n, gk[i]]));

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
    if (parado) {
      const q = achaPessoa(e);                         // clicou num jogador: a câmera vai pro rosto dele
      if (q) { focaPessoa(q.nick); balao(q.nick, q.nick, 'nome'); return; }
      const a = acha(e); if (a) clica(a);
    }
  });
  cv.addEventListener('pointerleave', () => marca(r, null));
  r.acha = acha;
  const achaPessoa = e => {                            // caixa invisível em volta de cada boneco (o corpo animado é caro de testar)
    const b = cv.getBoundingClientRect();
    ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const vivos = r.gente.filter(p => p.o.parent && p.nick && p.hit);
    const hp = ray.intersectObjects(vivos.map(p => p.hit), false)[0]; if (!hp) return null;
    const hc = ray.intersectObjects(r.alvos, true)[0];
    if (hc && hc.distance < hp.distance - 0.3) return null;   // tem parede/móvel na frente
    return vivos.find(p => p.hit === hp.object) || null;
  };

  const timer = r.timer = new THREE.Timer(); timer.connect(document);
  renderer.setAnimationLoop(() => {
    timer.update();
    if (!r.opc.ativo || !r.opc.ativo()) return;     // só desenha com a Sede na tela
    const dt = Math.min(Math.max(timer.getDelta(), 0), 0.1); r.t += dt; const t = r.t;
    if (r.casa !== 'quarto' && t > (r.proxPasseio ??= t + 8)) { r.proxPasseio = t + 7 + Math.random() * 6; passeia(r); }
    passoVan(r, t); passoEvento(r, t);
    for (const p of r.gente) {
      if (!p.o.parent) continue;
      if (p.espera) { if (t < p.espera) { p.o.visible = false; continue; } p.espera = 0; p.o.visible = true; }
      desmexe(p); p.mixer.update(dt);
      if (p.anda) passoAnda(p, dt, t);
      if (p.sai && !p.anda) { p.sai = false; p.o.removeFromParent(); continue; }
      if (p.deitado) p.reage = null; else if (p.reage) passoReage(p, t); else if (!p.anda && p.o.position.y) p.o.position.y = 0;
      const danca = !p.anda && !p.deitado && /festa|fotos|niver|faxina|reuniao dono|idolo npc/.test(p.c || '');
      if (danca !== !!p.dancando) { p.dancando = danca; if (danca) { p.aSent?.stop(); p.aPar?.play(); p.o.position.z = p.mod && p.mod.k === 'cozinha' ? -0.32 : 0.55; } else { p.aPar?.stop(); p.aSent?.play(); p.o.position.z = 0; } }
      if (danca && !/festa/.test(p.c)) {                                                         // fotos: pose parada; aniversário: bate palma
        if (/faxina/.test(p.c)) { const k = Math.sin(t * 3.2 + p.fase); mexe(p, 'L_Upperarm', k * 0.35, 0, -0.25); mexe(p, 'R_Upperarm', k * 0.35, 0, 0.25); mexe(p, 'Spine02', 0.08, 0, 0); p.o.rotation.y = Math.sin(t * 0.4 + p.fase) * 1.2; }
        else if (/reuniao/.test(p.c)) { const k = Math.max(0, Math.sin(t * 2.4)); mexe(p, 'R_Upperarm', -0.6 * k, 0, 0.5 + 0.3 * k); p.o.rotation.y = Math.PI; }
        else if (/niver/.test(p.c)) { const k = Math.max(0, Math.sin(t * 9 + p.fase)); mexe(p, 'L_Upperarm', 0, -0.5 - k * 0.25, -0.3); mexe(p, 'R_Upperarm', 0, 0.5 + k * 0.25, 0.3); }
        else if (!/npc/.test(p.c)) { mexe(p, 'L_Upperarm', 0, 0, -0.35); mexe(p, 'R_Upperarm', 0, 0, 1.2); }
      } else
      if (danca) {                                                                                 // FESTA: pula no ritmo (125 bpm) e alterna os braços
        const bt = t * 2.083 * Math.PI + p.fase, s = Math.abs(Math.sin(bt));
        p.o.position.y = s * 0.1; p.o.rotation.y = Math.sin(t * 0.9 + p.fase) * 0.6;
        mexe(p, 'L_Upperarm', 0, 0, -0.4 - 0.8 * Math.max(0, Math.sin(bt))); mexe(p, 'R_Upperarm', 0, 0, 0.4 + 0.8 * Math.max(0, -Math.sin(bt)));
        mexe(p, 'Spine02', 0, 0, Math.sin(bt) * 0.12);
      }
      mexe(p, 'Spine02', Math.sin(t * 1.6 + p.fase) * 0.015, 0, 0);                   // respira
      if (p.digita && !p.anda) {                                                                  // digita (cabeça parada)
        mexe(p, 'L_Hand', Math.max(0, Math.sin(t * 14 + p.fase)) * 0.12, 0, 0);
        mexe(p, 'R_Hand', 0, 0, Math.sin(t * 3.1 + p.fase) * 0.08);
      }
    }
    if (r.festaOn && r.festaG) {
      r.festaG.children.forEach((o, i) => { if (o.isPointLight) { const a = t * 1.3 + i * 2.1; o.position.set(Math.cos(a) * 1.1, 2.1, Math.sin(a) * 1.1); o.intensity = 2.2 + Math.sin(t * 8.3 + i * 2) * 0.9; } });
      if (r.globo) r.globo.rotation.y = t * 1.4;
    }
    // foco: a câmera vai até um cômodo por alguns segundos e volta
    const foco = r.foco && t < r.foco.ate ? r.foco : null;
    if (r.giro) passoGiro(r, t);
    const alvo = foco ? foco.alvo : r.base.alvo, raio = foco ? foco.raio ?? 6.2 : r.base.raio, alt = foco ? foco.alt ?? 4.4 : r.base.alt;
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
  if (e.fora != null) {
    if (r.foraAntes != null && e.fora !== r.foraAntes && r.rua) { r.vanAnim = { modo: e.fora ? 'ida' : 'volta', t0: r.t || 0 }; const v = fazVan(r); if (r.ultimo.corOrg) v.userData.faixa.color.set(r.ultimo.corOrg); }
    r.foraAntes = e.fora;
  }
  if ('tv' in e) desenhaTV(r, e.tv);
  if (e.gente || e.corOrg || e.corCamiseta) poeGente(r, r.ultimo.gente || [], r.ultimo);
  if (e.gente && r.mods.estudio) pintaNeon(r.mods.estudio, e.gente.some(g => g.k === 'estudio' && /live/.test(g.c)));
  if (e.gente) ligaFesta(r, e.gente.some(g => /festa/.test(g.c)));
  if ('evento' in e) mostraEvento(r, e.evento);
  if (e.divs && r.mods.escritorio) placas(r, e.divs);
  if (e.org) desenhaBanner(r, e.org);
  if (e.foco) focaEm(r, e.foco, 3);
}
// quintal da casa: grama, cerca baixa e árvores (peças aprovadas D.3 e D.4)
function quintal(r, mods) {
  const xs = mods.map(m => m.x), zs = mods.map(m => m.z);
  const x0 = Math.min(...xs) - MOD / 2 - 1.2, x1 = Math.max(...xs) + MOD / 2 + 1.2, z0 = Math.min(...zs) - MOD / 2 - 1.2, z1 = Math.max(...zs) + MOD / 2 + 4.2;
  const g = new THREE.Group(); r.scene.add(g);
  const grama = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.1, z1 - z0), new THREE.MeshStandardMaterial({ color: 0x2f5d34, roughness: 1 }));
  grama.position.set((x0 + x1) / 2, -0.17, (z0 + z1) / 2); grama.receiveShadow = true; g.add(grama);
  for (const [ax, az, bx, bz] of [[x0, z1, x1, z1], [x1, z0, x1, z1]]) {          // cerca na frente e na direita (o fundo e a esquerda ficam de parede)
    const comp = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(comp)), rot = bz === az ? 0 : Math.PI / 2;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, c = peca(r, 'cerca', g, ax + (bx - ax) * t, -0.12, az + (bz - az) * t, rot);
      c.scale.x = comp / n;
    }
  }
  const arvore = (x, z, s) => peca(r, 'arvore', g, x, -0.12, z, x * 1.7 + z, s);
  arvore(x1 - 0.7, z1 - 0.9, 1.1); arvore(x0 + 0.8, z1 - 0.8, 0.9); arvore(x1 - 0.7, z0 + 0.9, 1.0);
  // peças G.1-G.6: caminho de pedras da cozinha até a cerca, postes, correio, canteiros, arbustos e churrasqueira
  const Y = -0.12, zf = Math.max(...zs) + MOD / 2, frente = mods.filter(m => m.z === Math.max(...zs));
  const px = (mods.find(m => m.k === 'cozinha') || frente[0]).x, fx = Math.min(...frente.map(m => m.x));
  const L = z1 - zf - 0.3, n = Math.max(1, Math.round(L));
  for (let i = 0; i < n; i++) peca(r, 'pedras', g, px, Y, zf + 0.15 + (i + 0.5) * L / n, (i % 2) * Math.PI).scale.z = L / n;
  for (const s of [-1, 1]) { peca(r, 'poste', g, px + 0.7 * s, Y, z1 - 0.5); peca(r, 'arbusto', g, px + 0.95 * s, Y, zf + 0.4, s, 0.9 + 0.15 * (s > 0)); }
  peca(r, 'correio', g, px + 1.25, Y, z1 - 0.35);
  const asf = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 40, 0.06, 2.1), new THREE.MeshStandardMaterial({ color: 0x2b2a33, roughness: 1 }));   // rua
  asf.position.set((x0 + x1) / 2, -0.19, z1 + 1.15); asf.receiveShadow = true; g.add(asf);
  for (let x = x0 - 20; x < x1 + 20; x += 1.6) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.01, 0.08), new THREE.MeshBasicMaterial({ color: 0xd8d2a8 })); f.position.set(x, -0.155, z1 + 1.95); g.add(f); }
  r.rua = { x: px, frente: new THREE.Vector3(px, 0, zf + 0.6), porta: new THREE.Vector3(px, 0, z1 + 0.35), zVan: z1 + 1.15 };   // DIA DE CAMPEONATO: a van para aqui
  for (const s of [-1, 1]) peca(r, 'canteiro', g, fx + 0.75 * s, Y, zf + 0.3);
  peca(r, 'churrasqueira', g, fx, Y, zf + 2.5); r.churras = new THREE.Vector3(fx, Y, zf + 2.5);
  peca(r, 'arbusto', g, x1 - 0.6, Y, zf - 1.2, 0.7, 0.85); peca(r, 'arbusto', g, x1 - 0.6, Y, zf - 2.6, 2.1, 1.0);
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
  if (R && R.musica) musicaFesta(R, false);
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
// clique no jogador: quem está no PC gira a cadeira pra câmera e ela chega perto do rosto (óculos, fone, chapéu)
export function focaPessoa(nick) {
  if (!R) return; const r = R, pe = (r.ultimo.gente || []).find(g => g.nick === nick);
  if (!pe) return;
  const p = r.gente.find(x => x.nick === pe.nick && x.o.parent);
  if (!p || !p.vaga || p.anda || r.casa === 'quarto' || !r.cam) { focaEm(r, pe.ceo && /dorme|lesao/.test(pe.c) ? 'dono' : pe.k, 4); return; }
  if (r.giro) fimGiro(r);
  const SEG = 6, cab = new THREE.Vector3(); r.scene.updateMatrixWorld();
  const v = p.vaga, ang = r.angBase + Math.sin(r.tempoGiro * 0.12) * 0.3 + r.angManual;
  if (v.tipo === 'pc' && v.cad) {                    // gira a cadeira em volta do assento até olhar pra câmera
    const f = new THREE.Vector3(0, 0, 1).transformDirection(v.obj.matrixWorld);
    let d = (ang + 0.25) - Math.atan2(f.x, f.z); d = Math.atan2(Math.sin(d), Math.cos(d));
    r.giro = { v, p, d, t0: r.t || 0, ate: (r.t || 0) + SEG, digita: p.digita }; p.digita = false;
    aplicaGiro(v, d); r.scene.updateMatrixWorld();
  }
  (p.ossos.Head || p.o).getWorldPosition(cab); cab.y += 0.12;
  if (r.giro && r.giro.v === v) aplicaGiro(v, 0);
  r.foco = { alvo: cab, raio: 3.4, alt: cab.y + 1.35, ate: (r.t || 0) + SEG };
}
const ZC = () => EST.cadeiraZ;
function aplicaGiro(v, th) {                         // cadeira e boneco giram juntos em volta do centro do assento
  const cz = ZC(); v.cad.rotation.y = th; v.obj.rotation.y = th;
  v.obj.position.set(-cz * Math.sin(th), 0, cz - cz * Math.cos(th));
}
function passoGiro(r, t) {
  const g = r.giro, e = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  if (t >= g.ate) { fimGiro(r); return; }
  aplicaGiro(g.v, g.d * e((t - g.t0) / 0.7) * (1 - e((t - (g.ate - 0.8)) / 0.8)));
}
function fimGiro(r) { const g = r.giro; r.giro = null; aplicaGiro(g.v, 0); if (g.p.vaga === g.v) g.p.digita = g.digita; }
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
const PECAS_CASA = ['pedras', 'canteiro', 'arbusto', 'poste', 'churrasqueira', 'correio', 'piscina', 'espreguicadeira', 'arvore', 'cerca', 'esteira', 'supino', 'halteres', 'balcao', 'vaso', 'pedestal', 'telao', 'softbox', 'ilha',
  'beliche', 'guardaroupa', 'colchao', 'ringlight', 'roteador', 'poltrona', 'banco', 'bancada', 'geladeira', 'mesajantar', 'cadeirajantar', 'sofa', 'racktv', 'pufe', 'mesinha', 'mural', 'trofeu',
  'divisoria', 'criadomudo', 'fruteira', 'bagunca', 'tapetequarto', 'tapeteceo', 'tapetesala', 'espelho'];
// peça aprovada das casas (D.1-D.13), do apartamento (E.1-E.17) e pequenas (F.1-F.8), já em tamanho final; entra no pai na posição/giro dados
function peca(r, nome, pai, x = 0, y = 0, z = 0, rot = 0, esc = 1) {
  const o = clonaGlb(r.glbCasa[nome]); o.position.set(x, y, z); o.rotation.y = rot; o.scale.setScalar(esc); pai.add(o); return o;
}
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
  const vaga = { tipo: 'pc', obj: new THREE.Object3D(), cad, soCeo: !!op.soCeo }; st.add(vaga.obj); m.vagas.push(vaga);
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
  const vaga = { tipo: 'cama', cob, mat, pele, cabelo, corpo, cab, tc, soCeo: !!op.soCeo }; m.vagas.push(vaga); return vaga;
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
    const tapete = peca(r, 'tapeteceo', g, 0.2, 0, 0.45); m.porNivel.push([3, tapete]);
    // A.1 a A.5: modelos aprovados (tools3d/blender_quarto.py), já em tamanho final e virados certo
    const cama = alvo(r, 'cama', grupo(g, -L / 2 + 0.52, 0.55, 0, false));
    cama.add(clonaGlb(r.glb.cama));
    lugarCama(m, cama, 0, 0.52, 0, { soCeo: true });
    // estante: troféus aparecem conforme a ORG ganha (prateleiras em 0,45 e 0,88)
    const est = alvo(r, 'estante', grupo(g, -L / 2 + 0.22, -1.15, 0, false));
    est.add(clonaGlb(r.glb.estante));
    r.trofeus = [];
    [0xf2c94c, 0xa855f7, 0x22c55e, 0xd9d9e0, 0xf2c94c, 0xa855f7].forEach((c, i) => {
      const t = new THREE.Group(), cor = new THREE.MeshStandardMaterial({ color: c, metalness: 0.7, roughness: 0.3 });
      peca(r, 'trofeu', t).traverse(o => { if (o.isMesh && o.material.name === 'Trofeu_Cor') o.material = cor; });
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
    peca(r, 'mural', mur, 0.02, 0, 0, Math.PI / 2);
    // bagunça do nível 1: roupa no chão e latinha
    const bag = grupo(g, 0, 0); m.soNivel = [[1, bag]];
    peca(r, 'bagunca', bag);
    // PC do CEO (modelos aprovados)
    const st = alvo(r, 'pc', estacao(r, m, 0.5, zContraFundo(), Math.PI, { soCeo: true }));
    r.brilhoTela = new THREE.PointLight(0x9b6cff, 1.2, 2.5, 2); r.brilhoTela.position.set(0.5, 1.35, st.position.z - 0.55); g.add(r.brilhoTela);
  },

  // Quartos: 2 beliches (4 lugares de dormir) + guarda-roupa
  quartos(r, m) {
    for (const x of MOD >= 5.2 ? [-1.6, -0.4, 0.8] : [-1.15, 0.05]) {
      const b = grupo(m.g, x, -MOD / 2 + 1.12);
      peca(r, 'beliche', b);
      lugarCama(m, b, 0, 0.42, 0); lugarCama(m, b, 0, 1.52, 0);
    }
    peca(r, 'guardaroupa', m.g, Math.max(1.3, MOD / 2 - 0.55), 0, -MOD / 2 + 0.3);                          // guarda-roupa
    const chao = grupo(m.g, 0, 0); (m.ateNivel ??= []).push([2, chao]);
    for (const x of [-0.9, 0.9]) {                                                                       // colchões no chão (até o nível 2)
      const c = grupo(chao, x, MOD / 2 - 1.05, Math.PI / 2);
      peca(r, 'colchao', c);
      lugarCama(m, c, 0, 0.12, 0).max = 2;
    }
    nivel3(m, g3 => {                                                                    // Quarto individual: divisórias + criado-mudo com abajur
      for (const x of (MOD >= 5.2 ? [-1.0, 0.2, 1.4] : [-0.55, 0.65])) peca(r, 'divisoria', g3, x, 0, -MOD / 2 + 1.12);
      for (const x of (MOD >= 5.2 ? [-1.6, -0.4, 0.8] : [-1.15, 0.05])) {
        peca(r, 'criadomudo', g3, x + 0.36, 0, -MOD / 2 + 2.45);
      }
    });
    const tap = peca(r, 'tapetequarto', m.g, -0.55, 0, 1.1); m.porNivel.push([2, tap]);
  },

  // Estúdio de live: 2 PCs de live + ring lights + placa de neon + roteador (Internet)
  estudio(r, m) {
    for (const x of [-Math.max(0.86, MOD / 2 - 1.0), Math.max(0.86, MOD / 2 - 1.0)]) {
      estacao(r, m, x, zContraFundo(), Math.PI);
      peca(r, 'ringlight', m.g, x, 0, -MOD / 2 + 0.2);                                   // ring light no tripé, atrás do monitor
    }
    const neon = grupo(m.g, 0, -MOD / 2 + 0.05); neon.position.y = 2.45;
    const cvn = document.createElement('canvas'); cvn.width = 128; cvn.height = 40;
    const tn = new THREE.CanvasTexture(cvn); tn.colorSpace = THREE.SRGBColorSpace;
    neon.add(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.34), new THREE.MeshBasicMaterial({ map: tn })));
    const pn = new THREE.PointLight(0xff3b4f, 0, 3.5, 2); pn.position.set(0, 2.2, -1.2); m.g.add(pn);
    m.neon = { cv: cvn, tex: tn, luz: pn, on: null }; pintaNeon(m, false);
    nivel3(m, g3 => {                                                                    // Estúdio com luz: 2 softboxes + LED
      for (const x of [-MOD / 2 + 0.45, MOD / 2 - 0.45]) peca(r, 'softbox', g3, x, 0, -0.2, x < 0 ? 0.5 : -0.5);
      ledAlto(m, g3, 0xb36bff);
    });
    // roteador = Internet
    const rot = alvo(r, 'comodo:internet', grupo(m.g, 1.45, -MOD / 2 + 0.12)); rot.position.y = 2.1;
    peca(r, 'roteador', rot);
    for (const [x, z, rot] of [[-1.2, 0.75, 0.5], [-0.4, 1.15, 0.2], [0.4, 1.15, -0.2], [1.2, 0.75, -0.5]])  // poltronas: live pelo celular
      peca(r, 'poltrona', assento(m, x, z, rot, 0, { tipo: 'pc', semBanco: true }));
  },

  // Escritório das divisões (fase 5): 4 PCs, banco de espera e uma placa por divisão aberta na parede do fundo
  escritorio(r, m) {
    const z1 = zContraFundo() + 0.35;
    const cx = Math.max(0.86, MOD / 2 - 1.0), passo = MOD > 4 ? 2.0 : 1.78;
    for (const z of [z1, z1 + passo]) for (const x of [-cx, cx]) estacao(r, m, x, z, Math.PI);
    for (const x of [-cx, cx]) peca(r, 'banco', assento(m, x, MOD / 2 - 0.12, Math.PI, 0, { tipo: 'sofa', semBanco: true }));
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
    if (filas.length < 3) for (const x of [-cx, cx]) peca(r, 'banco', assento(m, x, MOD / 2 - 0.12, Math.PI, 0, { tipo: 'pc', semBanco: true })); // banco: espera a vez
    nivel3(m, g3 => {                                                                    // Setup pro: telão no fundo + LED verde no alto
      peca(r, 'telao', g3, 0, 2.1, -MOD / 2 + 0.07);
      ledAlto(m, g3, 0x22e07a);
    });
    const ar = r.decoAr = clonaGlb(r.glb.ar); ar.scale.setScalar(ESC); ar.rotation.y = Math.PI / 2; ar.position.set(-MOD / 2, 2.35, -0.2); m.g.add(ar); ar.visible = false;
    const qd = r.decoQuadro = clonaGlb(r.glb.quadro); qd.scale.setScalar(ESC); qd.rotation.y = -Math.PI / 4; qd.position.set(1.35, 0.28 * ESC, 1.3); m.g.add(qd); qd.visible = false;
    const luz = new THREE.PointLight(0x7aa2ff, 1.0, 4, 2); luz.position.set(0, 2.2, 0); m.g.add(luz); m.porNivel.push([2, luz]);
  },

  // Cozinha: bancada, geladeira, mesa com 4 lugares
  cozinha(r, m) {
    const g = grupo(m.g, 0, 0);
    peca(r, 'bancada', g, -0.45, 0, -MOD / 2 + 0.33);                                                   // pia + fogão
    peca(r, 'geladeira', g, 1.35, 0, -MOD / 2 + 0.37);
    const mz = 0.45;
    peca(r, 'mesajantar', g, 0, 0, mz);
    for (const x of [-0.35, 0.35]) for (const [z, rot] of [[mz - 0.75, 0], [mz + 0.75, Math.PI]]) peca(r, 'cadeirajantar', assento(m, x, z, rot, 0, { semBanco: true }));
    m.mesaZ = mz;
    const pz = grupo(m.g, 0, 0); pz.visible = false; m.pizza = pz;                                     // FESTA: 2 pizzas e copos na mesa
    for (const [x, rot] of [[-0.28, 0.3], [0.3, 1.2]]) {
      const cx = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.5), std(0xc9a26b)); cx.position.set(x, 0.92, mz); cx.rotation.y = rot; pz.add(cx);
      const mass = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 18), std(0xe0a44a)); mass.position.set(x, 0.95, mz); pz.add(mass);
      const molho = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.012, 18), std(0xd9452b)); molho.position.set(x, 0.968, mz); pz.add(molho);
      for (let i = 0; i < 6; i++) { const q = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 8), std(i % 2 ? 0x8a1f1f : 0xf3d36b)); q.position.set(x + Math.cos(i + rot) * 0.1, 0.978, mz + Math.sin(i + rot) * 0.1); pz.add(q); }
    }
    for (const [x, z, c] of [[-0.62, mz - 0.25, 0xff3b6b], [0.65, mz + 0.22, 0x3bb2ff], [0.02, mz + 0.3, 0x22e07a]]) { const cp = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.13, 10), std(c)); cp.position.set(x, 0.97, z); pz.add(cp); }
    const fr = grupo(m.g, 0, 0); m.porNivel.push([2, fr]);                                              // fruteira (nível 2)
    peca(r, 'fruteira', fr, 0, 0.905, mz);
    nivel3(m, g3 => {                                                                    // Cozinheira: ilha com banquetas e luminárias
      peca(r, 'ilha', g3, 0, 0, MOD / 2 - 0.75);
    });
  },

  // (nível 3 da cozinha e piscina do lazer vêm em extras3())
  // Lazer: sofá de 3 lugares de frente pra câmera, TV e 2 pufes
  lazer(r, m) {
    const sz = -MOD / 2 + 0.55;
    peca(r, 'sofa', grupo(m.g, 0, sz));
    for (const x of [-0.7, 0, 0.7]) assento(m, x, sz, 0, 0, { semBanco: true });
    peca(r, 'mesinha', m.g, 0, 0, 0.35);
    peca(r, 'racktv', m.g, 0, 0, 1.5, Math.PI);                                                        // rack com TV e videogame
    const cvt = document.createElement('canvas'); cvt.width = 256; cvt.height = 144; const ttv = new THREE.CanvasTexture(cvt); ttv.colorSpace = THREE.SRGBColorSpace;
    m.tv = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.48), new THREE.MeshBasicMaterial({ map: ttv }));               // DIA DE CAMPEONATO: o jogo na TV
    m.tv.position.set(0, TV_Y, 1.5 - TV_Z); m.tv.rotation.y = Math.PI; m.tv.visible = false; m.tv.userData = { cv: cvt, tex: ttv }; m.g.add(m.tv);
    for (const [x, rot] of [[-1.35, Math.PI / 2], [1.35, -Math.PI / 2]]) peca(r, 'pufe', assento(m, x, 0.35, rot, 0, { semBanco: true }), 0, 0, 0, 0, 1.1);
    const tap = peca(r, 'tapetesala', m.g, 0, 0, 0.3); m.porNivel.push([2, tap]);
    if (r.quintal) nivel3(m, g3 => {                                                     // Piscina: no quintal, na frente da sala
      const pz = MOD / 2 + 1.9;
      peca(r, 'piscina', g3, 0, 0, pz);
      for (const x of [-2.3, 2.3]) {
        const sp = grupo(g3, x, pz, x < 0 ? Math.PI / 2 : -Math.PI / 2);
        peca(r, 'espreguicadeira', sp, 0, 0, -0.05);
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
    peca(r, 'balcao', g, 0, 0, -0.6);
    for (const [x, z] of [[-MOD / 2 + 0.5, -MOD / 2 + 0.5], [MOD / 2 - 0.5, -MOD / 2 + 0.5]]) peca(r, 'vaso', g, x, 0, z, x > 0 ? 1.2 : 0.3);   // vasos
    for (const x of [-0.9, 0, 0.9]) peca(r, 'poltrona', assento(m, x, MOD / 2 - 0.7, Math.PI, 0, { semBanco: true }));  // poltronas de espera
    peca(r, 'pedestal', grupo(m.g, -MOD / 2 + 0.6, 0.9), 0, 0, 0, 0.4);                                   // pedestal com taça
  },

  // Gamehouse: academia (o pessoal de folga às vezes vem pra cá)
  academia(r, m) {
    const g = grupo(m.g, 0, 0);
    const le = MOD - 0.4, ne = Math.max(1, Math.round(le));                                              // espelho em painéis
    for (let i = 0; i < ne; i++) peca(r, 'espelho', g, -le / 2 + (i + 0.5) * le / ne, 1.2, -MOD / 2 + 0.02).scale.x = le / ne;
    for (const x of [-1.3, 0, 1.3]) peca(r, 'esteira', m.g, x, 0, -MOD / 2 + 1.1);                      // esteiras de frente pro espelho
    for (const x of [-1.2, 1.2]) {                                                                      // bancos de supino (lugar de sentar)
      peca(r, 'supino', assento(m, x, MOD / 2 - 1.0, 0, 0, { semBanco: true }));
    }
    peca(r, 'halteres', m.g, MOD / 2 - 0.45, 0, 0.2, -Math.PI / 2);                                       // suporte de halteres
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
  const p = { r, o, mats: {}, base: {}, ossos: {}, mexidos: new Set(), mixer: new THREE.AnimationMixer(o), fase: r.gente.length * 1.7 };
  o.traverse(x => {
    if (x.isBone) p.ossos[x.name] = x;
    if (x.isMesh) { x.raycast = () => {}; for (const m of [].concat(x.material)) if (m.name.startsWith('CEO_')) { p.mats[m.name.slice(4)] = m; p.base[m.name.slice(4)] = m.color.getHex(); } }
  });
  const sent = r.glb.ceo.animations.find(c => c.name === 'Sentado'); if (sent) { p.aSent = p.mixer.clipAction(sent); p.aSent.play(); }
  const par = r.glb.ceo.animations.find(c => c.name === 'Parado'); if (par) p.aPar = p.mixer.clipAction(par);
  p.hit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.7, 0.95), new THREE.MeshBasicMaterial({ visible: false }));
  p.hit.position.y = 0.85; o.add(p.hit);
  r.gente.push(p); return p;
}
const corDe = s => new THREE.Color(s || '#7c3aed').getHex();
// look pode ser número (bonecos comuns) ou 'L3'/'S16' (Lendas e estrelas com desenho próprio)
// estrelas e Lendas com desenho próprio: cores tiradas do desenho (tools3d/cores_estrelas.py) — [cabelo, pele, camiseta, calça, tênis]
const CORES_LOOK = {
  L1: [0x342e36, 0xfbdfc1, 0x2b272f, 0x556a8f, 0x2b272f],
  L2: [0x342e36, 0xfbdfc1, 0xf9f7f6, 0x342e36, 0x2b272f],
  L3: [0x38343e, 0xfbdfc1, 0xf9f7f6, 0x556a8f, 0x2b272f],
  L4: [0x9a4a30, 0xfbdfc1, 0x6a783b, 0x556a8f, 0x2b272f],
  L5: [0x342e36, 0xfbdfc1, 0xd2cfd3, 0x556a8f, 0x2b272f],
  L6: [0xf9f7f6, 0xfbdfc1, 0x774380, 0x556a8f, 0x2b272f],
  L7: [0x38343e, 0xfbdfc1, 0x38343e, 0x556a8f, 0x2b272f],
  L8: [0x38343e, 0xfbdfc1, 0xf9f7f6, 0x4b5774, 0x2b272f],
  S16: [0xfc4719, 0xfbcfa3, 0xe42f1c, 0x1b1716, 0xad817a],
  S18: [0x3a2a1e, 0xffc896, 0x4f5330, 0x464731, 0x1e1b19],
  S19: [0x46bcec, 0xffd8a9, 0xffe551, 0x3975b1, 0x767c8d],
  S20: [0x2baaa0, 0xffcfa0, 0x838c94, 0x42404c, 0x8b989f],
  S21: [0x9ed67e, 0xffdebe, 0xf4f7f0, 0x2a2b38, 0x7c937c],
  S22: [0x29272f, 0xfdd2a2, 0x2b3a5b, 0x2a395a, 0x5a555b],
  S23: [0x2a2420, 0xfed2a0, 0x488647, 0x355244, 0x355244],
  S25: [0x1e1a26, 0xf3dcc8, 0x3b294b, 0x4d345f, 0x6f5c6b],
  S26: [0xe3e3e7, 0xffcf9e, 0x4e525f, 0x273045, 0x2a262e],
  S27: [0x2c2b31, 0xfed1a1, 0x845482, 0xfefefe, 0x454044],
  S28: [0xb87e55, 0xfec795, 0xfd8715, 0xfd8715, 0x7f6654],
  S29: [0x4e3321, 0xffcd9c, 0x74af63, 0x3e554b, 0x979089],
  S30: [0x3a2a1e, 0xf1caa6, 0x693f28, 0x352925, 0x1c1411],
  S31: [0x8a8a8a, 0xf3dcc8, 0xb4babb, 0x29292d, 0x29292d],
  S32: [0xffcf33, 0xfcce9f, 0x322e2d, 0x3e4449, 0x978770],
  S33: [0x6f432b, 0xfcdcbb, 0x885433, 0x9d633c, 0xbc9375],
  S34: [0x22201f, 0xffd09d, 0xfafaf8, 0x2b2c33, 0x8c6e66],
  S35: [0xbfbdbb, 0xf9c39b, 0xa46c9b, 0x4a384d, 0x302b3a],
  S36: [0xd1f0f6, 0xffdeba, 0xf1f8fa, 0x373b49, 0x262532],
  S37: [0xb1572d, 0xfacca5, 0xfefaef, 0xfdf8ef, 0x592518],
  S38: [0x3b3642, 0xfecda3, 0x3d5478, 0x3d5478, 0x807f87],
  S39: [0x39271d, 0xd28051, 0xfbc833, 0x28272e, 0x6d6665],
  S40: [0x2b3443, 0xffc290, 0x2a2932, 0x34363f, 0x2a2932],
  S41: [0x6b4426, 0xfdc998, 0x877552, 0x877552, 0x4a3427],
  S42: [0xe1a257, 0xf8ddc0, 0xe2a559, 0xd18d43, 0x6f371a],
  S43: [0xab744c, 0xffd0a5, 0x558b82, 0xd59b74, 0x5e3624],
  S44: [0xefb7b5, 0xffe4c9, 0x3f4b7d, 0x312c43, 0xa3929b],
  S45: [0x1e1c20, 0xfadcbf, 0x323238, 0x25232b, 0x8e8c8e],
  S46: [0x3a2a1e, 0xffd3a9, 0x9ea2a6, 0x22212c, 0x22212c],
  S47: [0x473830, 0xfec59a, 0xe2332a, 0xe2332a, 0x73493e],
  S48: [0x25242a, 0xfce0bf, 0x3d3332, 0x25242a, 0x111016],
  S49: [0x71442b, 0xf0d5be, 0xb58f77, 0x3a2e2b, 0x978477],
  S50: [0x6b4426, 0xffcb99, 0xb5823b, 0x4a627b, 0x613919],
  S51: [0xdbb1e4, 0xf3dcc8, 0xdbb1e4, 0x42364d, 0x846991],
  S52: [0x61412e, 0xffd2a6, 0xdcbd97, 0x473023, 0x37251b],
  S53: [0xf59d3c, 0xf7cea4, 0xc9834a, 0xc6824a, 0x634636],
  S54: [0x794429, 0xffca9b, 0xd26354, 0x41444e, 0x41444e],
  S55: [0xfb5e26, 0xf8cba4, 0x3d2d2b, 0x483b38, 0x371c14],
  S56: [0x67ab49, 0xfcca99, 0x398e47, 0x3b7a3f, 0x404f3c],
  S57: [0x6b4426, 0xffbb81, 0xef6e13, 0x6d4b34, 0x4e3122],
  S58: [0x4a2e1e, 0xffcf9f, 0xcc864d, 0x9b5e3b, 0x4f2516]
};
// peças de cabeça das estrelas (tools3d/blender_cabeca.py): [peça, cor, cor2, virado pra trás]
const CABECA_LOOK = {
  L4: [['bone', 0xf4f4f4, 0x4e6b2f], ['fone', 0x1c1c22, 0xf0b020]],
  S18: [['boina', 0x596639, 0x3d4a22]],
  S23: [['capuz', 0x478947, 0x478947]],
  S25: [['capuz', 0x533868, 0x533868]],
  S30: [['quepe', 0x634836, 0x634836]],
  S31: [['capuz', 0x797674, 0x797674]],
  S33: [['orelharedonda', 0x6f432b, 0xc89060]],
  S34: [['bone', 0x34353a, 0x34353a, 1]],
  S41: [['bandana', 0xda4739, 0xda4739]],
  S45: [['gorropinguim', 0x26262b, 0x26262b]],
  S46: [['capuz', 0xa7a6a8, 0xa7a6a8], ['orelharedonda', 0xa7a6a8, 0xe8a0a8]],
  S50: [['chapeupalha', 0xc79245, 0xc79245]],
  S51: [['capuz', 0xdbb1e4, 0xdbb1e4], ['orelhagato', 0xdbb1e4, 0xf2b8d8]],
  S53: [['tangerina', 0xf59d3c, 0xf59d3c]],
  S57: [['capacete', 0xfdd036, 0xfdd036]],
  S58: [['capuz', 0xcb854c, 0xcb854c], ['orelharedonda', 0xcb854c, 0xd8a070]],
  L2: [['fone', 0x1c1c22, 0xf0b020]],
  L3: [['fone', 0x1c1c22, 0xf0b020]],
  L7: [['fone', 0x1c1c22, 0xf0b020]],
  S19: [['fone', 0x22222a, 0x2e2e3a]],
  S20: [['fone', 0x2a2a34, 0x3c3c4c]],
  S35: [['fone', 0x6a5a80, 0x8a7aa0], ['oculos', 0x8a8a90, 0x8a8a90]],
  S39: [['fone', 0x2a2420, 0x3a302a]],
  S22: [['oculos', 0x1c1c22, 0x1c1c22]],
  S29: [['oculos', 0x2a2420, 0x2a2420]],
  S49: [['oculos', 0x8a6a4a, 0x8a6a4a]]
};
const PECAS_CABECA = ['bone', 'boina', 'quepe', 'capuz', 'orelharedonda', 'orelhagato', 'bandana', 'gorropinguim', 'chapeupalha', 'tangerina', 'capacete', 'fone', 'oculos'];
// a textura do boneco (uma só pro corpo todo) já tem cor; cor média (linear) de cada parte, medida no ceo.glb.
// Dividir por ela faz a cor final sair igual à do desenho, mantendo o desenho da textura (olhos, dobras).
const MEDIA_TEX = { Cabelo: [0.087, 0.06, 0.053], Pele: [0.309, 0.116, 0.067], Camiseta: [0.532, 0.51, 0.496], Calca: [0.07, 0.065, 0.069], Meia: [0.033, 0.03, 0.034] };
function tingeTex(m, k, hex) { if (!m) return; const t = MEDIA_TEX[k]; m.color.setHex(hex); m.color.r /= t[0]; m.color.g /= t[1]; m.color.b /= t[2]; }
const numLook = v => Math.abs(parseInt(String(v ?? 0).replace(/\D/g, ''), 10) || 0);
function pinta(p, pe, e) {
  for (const k in p.base) p.mats[k].color.setHex(p.base[k]);
  const dorme = /dorme|lesao/.test(pe.c || ''), lista = pe.ceo ? null : CABECA_LOOK[pe.look];
  poeCabeca(p, lista && dorme ? lista.filter(x => /capuz|orelha|gorro/.test(x[0])) : lista);   // na cama: sem chapéu, boné, óculos e fone
  if (pe.ceo) { if (e.corCamiseta) p.mats.Camiseta?.color.set(e.corCamiseta); return; }
  const l = numLook(pe.look), d = CORES_LOOK[pe.look];
  if (d) { ['Cabelo', 'Pele', 'Camiseta', 'Calca', 'Meia'].forEach((k, i) => tingeTex(p.mats[k], k, d[i])); return; }
  tingeTex(p.mats.Camiseta, 'Camiseta', corDe(pe.cor || e.corOrg));
  tingeTex(p.mats.Pele, 'Pele', PELES[l % PELES.length]);
  tingeTex(p.mats.Cabelo, 'Cabelo', CABELOS[(l * 3 + 1) % CABELOS.length]);
  tingeTex(p.mats.Calca, 'Calca', 0x2b2838);
}
// chapéu/capuz preso no osso da cabeça: as peças foram feitas no espaço do boneco parado, então
// o inverso do osso na pose de ligação leva elas pro espaço do osso
function poeCabeca(p, lista) {
  const chave = JSON.stringify(lista || null); if (p.chaveCab === chave) return; p.chaveCab = chave;
  if (p.cab) { p.cab.removeFromParent(); p.cab = null; }
  const osso = p.ossos.Head; if (!lista || !osso || !p.r.glbCab) return;
  let sk = null; p.o.traverse(x => { if (x.isSkinnedMesh && !sk) sk = x.skeleton; });
  const i = sk ? sk.bones.indexOf(osso) : -1; if (i < 0) return;
  const g = new THREE.Group();
  for (const [nome, c1, c2, tras] of lista) {
    const o = clonaGlb(p.r.glbCab[nome]); if (tras) o.rotation.y = Math.PI;
    o.traverse(x => { if (!x.isMesh) return; x.raycast = () => {}; const m = x.material;
      if (m.name === 'Acc_Cor') m.color.setHex(c1); else if (m.name === 'Acc_Cor2') m.color.setHex(c2); });
    g.add(o);
  }
  g.applyMatrix4(sk.boneInverses[i]); osso.add(g); p.cab = g;
}
// deitado: o boneco em pé (pose Parado) girado de costas na cama; cabeça no travesseiro (z -0,55 da cama)
const DEITA = { y: 0.3, z: 0.9 };
function deita(p, s) {
  if (!!p.deitado === s) return; p.deitado = s;
  if (s) { p.aSent?.stop(); p.aPar?.play(); } else { p.aPar?.stop(); p.aSent?.play(); }
}
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
const TV_Y = 0.98, TV_Z = 0.07;
function desenhaTV(r, tv) {
  const m = r.mods.lazer; if (!m || !m.tv) return; m.tv.visible = !!tv; if (!tv) return;
  const chave = JSON.stringify(tv); if (m.tv.userData.chave === chave) return; m.tv.userData.chave = chave;
  const { cv, tex } = m.tv.userData, c = cv.getContext('2d');
  const gr = c.createLinearGradient(0, 0, 0, 144); gr.addColorStop(0, '#1d1636'); gr.addColorStop(1, '#0b0814'); c.fillStyle = gr; c.fillRect(0, 0, 256, 144);
  c.fillStyle = '#ff3b4f'; c.beginPath(); c.arc(18, 16, 5, 0, 7); c.fill(); c.font = '700 13px system-ui, sans-serif'; c.fillStyle = '#ffd0d5'; c.fillText('AO VIVO · ' + (tv.nome || 'CAMPEONATO'), 28, 21, 220);
  for (const [i, sig, cor] of [[0, tv.eu, tv.c1], [1, tv.riv, tv.c2]]) {
    const x = i ? 140 : 20; c.fillStyle = cor || '#7c3aed'; c.fillRect(x, 44, 96, 30);
    const lum = parseInt((cor || '#7c3aed').slice(1, 3), 16) * 0.3 + parseInt((cor || '#7c3aed').slice(3, 5), 16) * 0.59 + parseInt((cor || '#7c3aed').slice(5, 7), 16) * 0.11;
    c.fillStyle = lum > 150 ? '#111' : '#fff'; c.font = '800 18px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(sig || '', x + 48, 66, 90);
  }
  c.fillStyle = '#fff'; c.font = '800 44px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(tv.placar[0] + '  :  ' + tv.placar[1], 128, 124); c.textAlign = 'left';
  tex.needsUpdate = true;
}
// DIA DE CAMPEONATO: van que leva e traz o time
function fazVan(r) {
  if (r.van) return r.van;
  const g = new THREE.Group(), cor = new THREE.MeshStandardMaterial({ color: 0xf2f0f7, roughness: 0.5 }), vid = new THREE.MeshStandardMaterial({ color: 0x1a2030, roughness: 0.2, metalness: 0.3 });
  const faixa = new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.6 }); g.userData.faixa = faixa;
  const caixa = (w, h, d, mt, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  caixa(2.5, 1.05, 1.15, cor, 0, 0.78, 0); caixa(0.7, 0.75, 1.13, cor, 1.5, 0.62, 0);
  caixa(2.52, 0.16, 1.17, faixa, 0, 0.62, 0);
  caixa(0.05, 0.4, 1.0, vid, 1.86, 0.82, 0); for (const z of [-0.58, 0.58]) { caixa(1.9, 0.36, 0.02, vid, -0.1, 1.0, z); caixa(0.5, 0.32, 0.02, vid, 1.45, 0.85, z); }
  for (const x of [-0.85, 1.25]) for (const z of [-0.52, 0.52]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 14), new THREE.MeshStandardMaterial({ color: 0x15131c })); w.rotation.x = Math.PI / 2; w.position.set(x, 0.24, z); g.add(w); }
  g.visible = false; r.scene.add(g); r.van = g; return g;
}
function passoVan(r, t) {
  const A = r.vanAnim; if (!A || !r.rua) return; const u = t - A.t0, fim = A.modo === 'ida' ? 9 : 7, van = fazVan(r), X = r.rua.x;
  van.visible = u < fim + 2.2; if (!van.visible) { r.vanAnim = null; return; }
  const ease = k => k * k * (3 - 2 * k);
  const x = u < 2 ? X - 14 * (1 - ease(u / 2)) : u < fim ? X : X + 14 * ease(Math.min(1, (u - fim) / 2.2));
  van.position.set(x, -0.12, r.rua.zVan);
  if (A.modo === 'ida' && u >= fim) for (const p of r.gente) if (p.sai) { p.sai = false; p.anda = null; p.o.removeFromParent(); }   // quem não chegou embarca
}
const vagaVale = (m, v) => (!v.min || m.nivel >= v.min) && (!v.max || m.nivel <= v.max);   // vaga de móvel que só existe em certo nível
// cada um vai pro lugar do que está fazendo: PC (joga/live), assento (folga) ou cama (dorme/lesão)
function poeGente(r, gente, e) {
  const chave = JSON.stringify([gente, e.corOrg, e.corCamiseta]); if (chave === r.chaveGente) return; r.chaveGente = chave;
  if (r.giro) fimGiro(r);                            // cadeira girada volta antes de trocar as pessoas de lugar
  const antes = {};                                   // FASE 4: onde cada um estava, pra andar até o lugar novo
  for (const nick in r.porNick) { const a = r.porNick[nick]; if (a && a.obj && a.obj.parent && a.obj.visible !== false) antes[nick] = a.obj.getWorldPosition(new THREE.Vector3()); }
  for (const m of Object.values(r.mods)) for (const v of m.vagas) { v.ocupada = false; if (v.cob) v.cob.visible = false; }
  for (const p of r.gente) { p.o.removeFromParent(); p.digita = false; paraDeAndar(p); p.o.visible = true; p.espera = 0; p.sai = false; }
  r.porNick = {};
  // ROTINA: quem continua no mesmo cômodo fica no mesmo lugar (não troca de cadeira quando outro sai pro café)
  const tipoDe = pe => /dorme|lesao/.test(pe.c) ? 'cama' : /joga|live/.test(pe.c) ? 'pc' : 'sofa';
  const modDe = pe => { const m = r.mods[pe.k]; return pe.ceo && (tipoDe(pe) === 'cama' || pe.k === 'dono' || !m) ? r.mods.dono : m; };
  const velha = r.vagaDe || {}, reserva = new Map(); r.vagaDe = {};
  for (const pe of gente) { const v = velha[pe.nick], m = modDe(pe); if (v && m && m.vagas.includes(v) && v.tipo === tipoDe(pe) && vagaVale(m, v)) reserva.set(v, pe.nick); }
  let usados = 0;
  for (const pe of gente) {
    const tipo = tipoDe(pe), m = modDe(pe);
    if (!m) continue;
    const minha = velha[pe.nick] && reserva.get(velha[pe.nick]) === pe.nick && !velha[pe.nick].ocupada ? velha[pe.nick] : null;
    const v = minha || m.vagas.find(v => v.tipo === tipo && !v.ocupada && !reserva.has(v) && vagaVale(m, v) && (pe.ceo ? true : !v.soCeo) && (!pe.ceo || m.k !== 'dono' || v.soCeo))
      || m.vagas.find(v => v.tipo === tipo && !v.ocupada && vagaVale(m, v) && (pe.ceo ? true : !v.soCeo) && (!pe.ceo || m.k !== 'dono' || v.soCeo))
      || (pe.ceo && m.vagas.find(v => v.soCeo && !v.ocupada && v.tipo === 'pc'));
    if (!v) continue;
    v.ocupada = true; if (pe.nick) r.vagaDe[pe.nick] = v;
    if (pe.nick) r.porNick[pe.nick] = v.tipo === 'cama' ? { obj: v.cob, off: new THREE.Vector3(0, 0.45, -0.55) } : null;
    if (v.tipo === 'cama') {
      const l = numLook(pe.look);
      v.mat.color.set(pe.ceo ? (e.corCamiseta || '#7c3aed') : (e.corOrg || '#7c3aed'));
      const d = !pe.ceo && CORES_LOOK[pe.look];
      v.pele.color.setHex(pe.ceo ? (r.gente[0]?.base.Pele ?? PELES[0]) : d ? d[1] : PELES[l % PELES.length]);
      v.cabelo.color.setHex(pe.ceo ? (r.gente[0]?.base.Cabelo ?? CABELOS[0]) : d ? d[0] : CABELOS[(l * 3 + 1) % CABELOS.length]);
      v.cob.visible = true;
      if (usados < MAX_GENTE) {                       // boneco de verdade deitado de barriga pra cima, coberta até o peito
        const p = r.gente[usados] || pessoa(r); usados++;
        pinta(p, pe, e); p.digita = false; deita(p, true);
        v.cob.add(p.o); p.o.position.set(0, DEITA.y, DEITA.z); p.o.rotation.set(-Math.PI / 2, 0, 0);
        v.cab.visible = v.tc.visible = false; v.corpo.position.set(0, 0.3, 0.4); v.corpo.scale.set(2.35, 0.9, 1.5);
        p.nick = pe.nick; p.c = pe.c; p.vaga = v; p.mod = m; p.div = !!pe.div;
      } else { v.cab.visible = v.tc.visible = true; v.corpo.position.set(0, 0.1, 0.25); v.corpo.scale.set(1.25, 1, 0.55); }
      continue;
    }
    if (usados >= MAX_GENTE) continue;
    const p = r.gente[usados] || pessoa(r); usados++;
    pinta(p, pe, e); deita(p, false); p.digita = v.tipo === 'pc' && !v.semPc; v.obj.add(p.o); p.o.position.set(0, 0, 0); p.o.rotation.set(0, 0, 0);
    p.nick = pe.nick; p.c = pe.c; p.vaga = v; p.mod = m; p.div = !!pe.div;
    if (pe.nick) r.porNick[pe.nick] = { obj: p.o, off: new THREE.Vector3(0, 1.5, 0) };
    const volta = r.vanAnim && r.vanAnim.modo === 'volta' && r.t - r.vanAnim.t0 < 0.5 && pe.nick && !antes[pe.nick] && r.rua;
    if (volta) {                                                                     // desce da van e entra em casa
      p.espera = r.t + 2 + usados * 0.35; andaAte(r, p, r.rua.porta.clone());
      if (p.anda) p.anda.pts.splice(1, 0, r.rua.frente.clone(), new THREE.Vector3(m.g.position.x, 0, m.g.position.z));
    } else if (pe.nick && antes[pe.nick] && r.pronto) andaAte(r, p, antes[pe.nick]);
  }
  if (r.vanAnim && r.vanAnim.modo === 'ida' && r.t - r.vanAnim.t0 < 0.5 && r.rua) {     // quem foi pro campeonato sai andando até a van
    const ficam = new Set(gente.map(g => g.nick));
    for (const pe of r.gentePrev || []) {
      if (!pe.nick || ficam.has(pe.nick) || !antes[pe.nick] || /dorme|lesao/.test(pe.c) || usados >= MAX_GENTE) continue;
      const p = r.gente[usados] || pessoa(r); usados++;
      pinta(p, pe, e); deita(p, false); p.digita = false; p.nick = null; p.c = 'sai'; p.vaga = null; p.mod = null; p.sai = true;
      r.scene.add(p.o); const de = antes[pe.nick].clone().setY(0), md = modDoPonto(r, de);
      p.anda = { pts: [de, ...(md ? [new THREE.Vector3(md.g.position.x, 0, md.g.position.z)] : []), r.rua.frente.clone(), r.rua.porta.clone()], i: 0, u: 0 };
      p.aSent?.stop(); p.aPar?.play(); posAnda(p);
    }
  }
  r.gentePrev = gente;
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
  const de = p.o.getWorldPosition(new THREE.Vector3()); p.vaga.ocupada = false; v.ocupada = true; p.vaga = v; p.mod = m; if (r.vagaDe && p.nick) r.vagaDe[p.nick] = v;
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
// placa AO VIVO do estúdio: apagada sem live, vermelha e piscando com alguém em live
// FESTA: luzes coloridas girando e globo no lazer, pizza na cozinha, sala escura e música
function ligaFesta(r, on) {
  if (!!r.festaOn === on) return; r.festaOn = on;
  const lz = r.mods.lazer;
  if (on && lz && !r.festaG) {
    const g = new THREE.Group(); lz.g.add(g); r.festaG = g;
    for (const c of [0xff2bd6, 0x2bd9ff, 0x9dff2b]) g.add(new THREE.PointLight(c, 2.2, 5, 1.6));
    r.globo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), new THREE.MeshStandardMaterial({ color: 0xdfe6f2, metalness: 0.9, roughness: 0.15, flatShading: true, emissive: 0x404858 }));
    r.globo.position.set(0, 2.35, 0); g.add(r.globo);
    const fio = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4), std(0x222222)); fio.position.set(0, 2.58, 0); g.add(fio);
  }
  if (r.festaG) r.festaG.visible = on;
  if (r.mods.cozinha && r.mods.cozinha.pizza) r.mods.cozinha.pizza.visible = on;
  musicaFesta(r, on);
}
// EVENTOS DA ROTINA: câmera de filmagem (entrevista e fotos), flash (fotos) e bolo com velas (aniversário)
function mostraEvento(r, tipo) {
  if (r.eventoTipo === tipo) return; r.eventoTipo = tipo;
  const lz = r.mods.lazer, cz = r.mods.cozinha;
  if (!r.evProps && lz) {
    const P = r.evProps = {};
    const cam = P.cam = new THREE.Group(); lz.g.add(cam); cam.position.set(1.05, 0, 0.95); cam.rotation.y = Math.PI + 0.75;
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, pe = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.15, 5), std(0x26232e)); pe.position.set(Math.sin(a) * 0.16, 0.55, Math.cos(a) * 0.16); pe.rotation.set(Math.cos(a) * 0.28, 0, -Math.sin(a) * 0.28); cam.add(pe); }
    const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.36), std(0x1b1a22, { roughness: 0.4 })); corpo.position.set(0, 1.18, 0); cam.add(corpo);
    const lente = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.16, 14), std(0x0d0c12, { roughness: 0.2, metalness: 0.4 })); lente.rotation.x = Math.PI / 2; lente.position.set(0, 1.18, 0.25); cam.add(lente);
    const ponto = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2b3b })); ponto.position.set(0.06, 1.3, 0.12); cam.add(ponto);
    P.flash = new THREE.PointLight(0xffffff, 0, 6, 1.4); P.flash.position.set(0, 1.5, 0.3); cam.add(P.flash);
    if (cz) {
      const b = P.bolo = new THREE.Group(); b.position.set(0, 0.905, cz.mesaZ || 0.45); cz.g.add(b);
      const prato = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.015, 20), std(0xf3f1f7)); prato.position.y = 0.008; b.add(prato);
      const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.13, 22), std(0xf4a7c5)); c1.position.y = 0.08; b.add(c1);
      const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 22), std(0xfbe7f0)); c2.position.y = 0.19; b.add(c2);
      P.chamas = [];
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, v = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6), std([0x60a5fa, 0xfbbf24, 0x4ade80, 0xa855f7, 0xf472b6][i])); v.position.set(Math.cos(a) * 0.08, 0.275, Math.sin(a) * 0.08); b.add(v);
        const ch = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc24a })); ch.scale.y = 1.6; ch.position.set(v.position.x, 0.325, v.position.z); b.add(ch); P.chamas.push(ch); }
      P.luzBolo = new THREE.PointLight(0xffb347, 0.9, 2.2, 1.5); P.luzBolo.position.set(0, 0.45, 0); b.add(P.luzBolo);
    }
  }
  const P = r.evProps; if (!P) return;
  if (!P.baldes) {                                                                     // faxina: balde com rodo em 3 cômodos
    P.baldes = [];
    for (const k of ['lazer', 'cozinha', 'treino']) { const m = r.mods[k]; if (!m) continue;
      const b = new THREE.Group(); b.position.set(MOD / 2 - 0.55, 0, MOD / 2 - 0.5); m.g.add(b); P.baldes.push(b);
      const bd = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.26, 14), std(0x2f7fd8)); bd.position.y = 0.13; b.add(bd);
      const ag = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.01, 14), std(0xbfe3ff, { roughness: 0.1 })); ag.position.y = 0.23; b.add(ag);
      const cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.25, 6), std(0xd7c08a)); cabo.position.set(0.22, 0.62, 0); cabo.rotation.z = -0.25; b.add(cabo);
      const rodo = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.06), std(0x2a2733)); rodo.position.set(0.07, 0.03, 0); b.add(rodo); }
    if (r.churras) {                                                                    // churrasco: brasa e fumaça
      const f = P.fumaca = new THREE.Group(); f.position.copy(r.churras); r.scene.add(f);
      P.brasa = new THREE.PointLight(0xff6a1a, 0, 3, 1.6); P.brasa.position.set(0, 1.0, 0); f.add(P.brasa);
      P.bolhas = []; for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xcfcfd6, transparent: true, opacity: 0.4, depthWrite: false })); f.add(b); P.bolhas.push({ b, f: i / 9 }); }
    }
  }
  P.cam.visible = tipo === 'entrevista' || tipo === 'fotos'; if (P.bolo) P.bolo.visible = tipo === 'niver';
  for (const b of P.baldes) b.visible = tipo === 'faxina';
  if (P.fumaca) P.fumaca.visible = tipo === 'churras';
  if (r.mods.cozinha && r.mods.cozinha.pizza) r.mods.cozinha.pizza.visible = tipo === 'pizza' || !!r.festaOn;
  P.flash.intensity = 0;
}
function passoEvento(r, t) {
  const P = r.evProps; if (!P || !r.eventoTipo) return;
  if (r.eventoTipo === 'fotos') { const k = (t * 0.55) % 1; P.flash.intensity = k < 0.05 ? 14 : 0; }     // flash a cada ~2 s
  if (r.eventoTipo === 'churras' && P.bolhas) { P.brasa.intensity = 1.6 + Math.sin(t * 11) * 0.5; for (const o of P.bolhas) { const k = (t * 0.25 + o.f) % 1; o.b.position.set(Math.sin(k * 6 + o.f * 9) * 0.15, 1.1 + k * 2.2, Math.cos(k * 5) * 0.1); o.b.scale.setScalar(0.6 + k * 1.8); o.b.material.opacity = 0.45 * (1 - k); } }
  if (r.eventoTipo === 'niver' && P.chamas) P.chamas.forEach((c, i) => { c.scale.set(1, 1.4 + Math.sin(t * 13 + i * 2) * 0.35, 1); });
}
function musicaFesta(r, on) {
  if (r.musica) { clearInterval(r.musica.iv); try { r.musica.ctx.close(); } catch (e) {} r.musica = null; }
  if (!on || localStorage.getItem('cluchk_som') === '0') return;
  const ctx = new (window.AudioContext || window.webkitAudioContext)(), saida = ctx.createGain(); saida.gain.value = 0.16; saida.connect(ctx.destination);
  document.addEventListener('pointerdown', () => ctx.resume(), { once: true }); ctx.resume();
  const ruido = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate), d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const BPM = 125, passo = 60 / BPM / 2, BAIXO = [55, 55, 65.4, 49];                      // colcheias; baixo em lá, dó, sol
  let n = 0, prox = ctx.currentTime + 0.1;
  const toca = () => {
    if (r !== R) return; saida.gain.value = document.hidden || (r.opc && r.opc.ativo && !r.opc.ativo()) ? 0 : 0.16;   // fora da Sede fica mudo
    while (prox < ctx.currentTime + 0.3) {
      const t = prox, bt = n % 8;
      if (bt % 2 === 0) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22); o.connect(g).connect(saida); o.start(t); o.stop(t + 0.24); }
      else { const f = ctx.createBufferSource(); f.buffer = ruido; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000; const g = ctx.createGain(); g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); f.connect(hp).connect(g).connect(saida); f.start(t); f.stop(t + 0.06); }
      if (bt === 4) { const f = ctx.createBufferSource(); f.buffer = ruido; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; const g = ctx.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); f.connect(bp).connect(g).connect(saida); f.start(t); f.stop(t + 0.16); }
      if (bt % 2 === 1) { const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = BAIXO[Math.floor(n / 8) % 4]; lp.type = 'lowpass'; lp.frequency.value = 400; g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + passo * 0.9); o.connect(lp).connect(g).connect(saida); o.start(t); o.stop(t + passo); }
      prox += passo; n++;
    }
  };
  r.musica = { ctx, iv: setInterval(toca, 100) };
}
function pintaNeon(m, on) {
  const N = m.neon; if (!N || N.on === on) return; N.on = on;
  const c = N.cv.getContext('2d'); c.fillStyle = '#14111c'; c.fillRect(0, 0, 128, 40); c.font = '700 26px Chakra Petch, sans-serif'; c.textAlign = 'center';
  if (on) { c.fillStyle = '#ff3b4f'; c.beginPath(); c.arc(13, 20, 6, 0, 7); c.fill(); }
  c.fillStyle = on ? '#ffd0d5' : '#3a3550'; c.fillText('AO VIVO', 68, 29); N.tex.needsUpdate = true;
}
function marcas(r, gente) {
  const vivos = new Set();
  for (const pe of gente) {
    if (!pe.nick || !r.porNick[pe.nick] || pe.div) continue;
    vivos.add(pe.nick);
    let el = r.marcas.get(pe.nick);
    if (!el) { el = document.createElement('span'); r.camada.appendChild(el); r.marcas.set(pe.nick, el); }
    el.className = pe.ver ? 'mk3d live' : pe.ceo ? 'mk3d ceo' : 'mk3d'; el.dataset.ver = pe.ver || '';
    if (pe.ver) { el.textContent = 'AO VIVO · ' + pe.ver; el.style.background = ''; }
    else if (pe.ceo) el.textContent = 'CEO'; else { el.textContent = ''; el.style.background = HUM[pe.hum] || HUM.v; }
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
  const N = r.mods.estudio && r.mods.estudio.neon; if (N) N.luz.intensity = N.on ? 1.1 + Math.sin(t * 5) * 0.5 : 0;
  const novoVer = t - (r.tVer || 0) > 1.2; if (novoVer) r.tVer = t;
  for (const [n, el] of r.marcas) {
    if (novoVer && el.dataset.ver) { const v = +el.dataset.ver; el.textContent = 'AO VIVO · ' + Math.max(1, Math.round(v * (1 + 0.07 * Math.sin(t * 0.35 + n.length)) + (Math.random() - 0.5) * v * 0.03)); }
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

const PR_MAX = () => innerWidth < 900 ? 1.25 : 1.5;    // celular: menos pixel, mesmo desenho
function redimensiona(r) {
  const w = r.el.clientWidth || 600, alto = r.el.dataset.alto === '1' ? r.el.clientHeight : 0, h = alto > 200 ? alto : Math.round(w * 0.56);
  r.renderer.setPixelRatio(Math.min(devicePixelRatio, PR_MAX()));
  r.renderer.setSize(w, h, false);
  r.renderer.domElement.style.width = '100%'; r.renderer.domElement.style.height = h + 'px';
  r.camera.aspect = w / h; r.camera.updateProjectionMatrix();
  r.fatorAsp = fatorAsp(r, w / h);
}
const fatorAsp = (r, asp) => r.casa === 'quarto' ? 1 : Math.min(1.7, Math.max(0.8, 1.8 / asp));

// ================================================================ PALCO (16/12): estádio das partidas presenciais
// nível 1 = ginásio (Copa Aberta, final da Liga) · 2 = arena (Qualificatória) · 3 = arena grande (Supercopa) · 4 = estádio (Copa Mundial)
// op: {chave, nivel, final, mapa (canvas do mapa), eu/riv: {sigla, nome, cor, gente:[{look,nick}]}, corCeo, ativo()}
let RP = null;
export const palcoMontado = () => RP ? RP.chave : null;
const TAM_PALCO = [null, { fil: 4, arco: 0.55, luz: 4 }, { fil: 6, arco: 0.95, luz: 6 }, { fil: 9, arco: 1.25, luz: 8 }, { fil: 13, arco: 1.5, luz: 10 }];
export async function montaPalco(el, op) {
  if (RP) desmontaPalco();
  const n = Math.max(1, Math.min(4, op.nivel || 1)), T = TAM_PALCO[n];
  const r = RP = { el, op, chave: op.chave, n, gente: [], vivo: true, t: 0, placar: [0, 0], festa: [0, 0], fas: [], modo: 'aberto', ateModo: 6, tex: [] };
  const renderer = r.renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.domElement.className = 'cena3d'; el.appendChild(renderer.domElement);
  const scene = r.scene = new THREE.Scene(); scene.background = new THREE.Color(0x07060d); scene.fog = new THREE.Fog(0x07060d, 34, 90);
  const camera = r.camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 160);
  r.ro = new ResizeObserver(() => redimPalco(r)); r.ro.observe(el); redimPalco(r);
  scene.add(new THREE.HemisphereLight(0x9a8cff, 0x140e20, 0.7));
  const key = new THREE.DirectionalLight(0xfff1e0, 1.5); key.position.set(4, 14, 12); scene.add(key);
  const corEu = corDe(op.eu.cor), corRiv = corDe(op.riv.cor);
  for (const [x, c] of [[-3.2, corEu], [3.2, corRiv]]) { const l = new THREE.PointLight(c, 18, 9, 1.6); l.position.set(x, 3.6, 1.5); scene.add(l); }

  const loader = new GLTFLoader(), carrega = arq => new Promise((ok, erro) => loader.load('arte/3d/' + arq, ok, undefined, erro));
  const [ceo, cadeira, mesa, kit, pedestal, trofeu] = await Promise.all(['ceo', 'cadeira', 'mesa', 'kit', 'casa/pedestal', 'casa/trofeu'].map(a => carrega(a + '.glb')));
  const gk = await Promise.all(PECAS_CABECA.map(a => carrega('cabeca/' + a + '.glb')));
  if (!r.vivo) return;
  r.glb = { ceo, cadeira, mesa, kit }; r.glbCasa = { pedestal, trofeu }; r.glbCab = Object.fromEntries(PECAS_CABECA.map((a, i) => [a, gk[i]]));
  const brilha = c => new THREE.MeshBasicMaterial({ color: c });
  const bx = (w, h, d, m, x, y, z, pai = scene) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); pai.add(o); return o; };

  // chão, palco e LEDs
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), std(0x0c0a13, { roughness: 0.95 })); chao.rotation.x = -Math.PI / 2; scene.add(chao);
  const H = 0.7;
  bx(13.5, H, 8.6, std(0x1b1726), 0, H / 2, 0);
  bx(13.5, 0.06, 0.06, brilha(0xb36bff), 0, H, 4.3); bx(13.5, 0.05, 0.06, brilha(corEu), 0, 0.08, 4.32);
  for (let i = 0; i < 3; i++) { const h = H * (i + 1) / 4; bx(3.2, h, 0.4, std(0x2a2438), 0, h / 2, 4.3 + (3 - i) * 0.4 - 0.2); }   // escadinha
  const pg = new THREE.Group(); pg.position.y = H; scene.add(pg);
  const mEu = { g: pg, vagas: [] }, mRiv = { g: pg, vagas: [] };
  for (let i = 0; i < 5; i++) { const z = -2.8 + i * 1.4; estacao(r, mEu, -2.7, z, Math.PI / 2); estacao(r, mRiv, 2.7, z, -Math.PI / 2); }
  // fundo de cada time: painel escuro com faixa na cor e placa com a sigla
  const placaTime = (t, cor) => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d');
    g.fillStyle = '#0d0b14'; g.fillRect(0, 0, 512, 128); g.fillStyle = cor; g.fillRect(0, 0, 512, 10); g.fillRect(0, 118, 512, 10);
    g.fillStyle = '#f5f3ff'; g.font = '900 64px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((t.sigla || '').toUpperCase(), 256, 66, 480);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; r.tex.push(tx); return tx;
  };
  for (const [s, t, cor] of [[-1, op.eu, corEu], [1, op.riv, corRiv]]) {
    bx(0.25, 2.6, 7.6, std(0x14111d), 4.35 * s, H + 1.3, -0.2);
    bx(0.08, 0.08, 7.6, brilha(cor), 4.2 * s, H + 2.55, -0.2); bx(0.08, 0.08, 7.6, brilha(cor), 4.2 * s, H + 0.12, -0.2);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), new THREE.MeshBasicMaterial({ map: placaTime(t, '#' + new THREE.Color(cor).getHexString()), fog: false }));
    pl.position.set(2.9 * s, H + 3.4, -0.6); scene.add(pl);
  }
  // telão com o mapa ao vivo e placar em cima
  const TW = 7 + n * 0.8, TH = TW * 0.5625, TY = H + 1.2 + TH / 2;
  bx(TW + 0.3, TH + 0.3, 0.2, std(0x15121c), 0, TY, -4.9);
  if (op.mapa) {
    const tm = r.texMapa = new THREE.CanvasTexture(op.mapa); tm.colorSpace = THREE.SRGBColorSpace; tm.repeat.set(1, 0.5625); tm.offset.set(0, 0.22); r.tex.push(tm);
    const tela = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), new THREE.MeshBasicMaterial({ map: tm, fog: false })); tela.position.set(0, TY, -4.78); scene.add(tela);
  }
  const cvP = r.cvPlacar = document.createElement('canvas'); cvP.width = 1024; cvP.height = 160;
  const tp = r.texPlacar = new THREE.CanvasTexture(cvP); tp.colorSpace = THREE.SRGBColorSpace; r.tex.push(tp);
  const pla = new THREE.Mesh(new THREE.PlaneGeometry(TW * 0.62, TW * 0.62 * 0.156), new THREE.MeshBasicMaterial({ map: tp, fog: false })); pla.position.set(0, TY + TH / 2 + 0.75, -4.78); scene.add(pla);
  bx(TW * 0.62 + 0.2, TW * 0.0967 + 0.2, 0.15, std(0x15121c), 0, TY + TH / 2 + 0.75, -4.9);
  desenhaPlacar(r);
  // treliça de luzes com fachos coloridos
  const trel = std(0x55525e, { metalness: 0.6, roughness: 0.4 }), LX = 7.2, LY = TY + TH / 2 + 2.2;
  for (const s of [-1, 1]) bx(0.25, LY, 0.25, trel, LX * s, LY / 2, -4.6);
  bx(LX * 2 + 0.25, 0.25, 0.25, trel, 0, LY, -4.6); bx(LX * 2 + 0.25, 0.25, 0.25, trel, 0, LY, 1.2);
  for (const s of [-1, 1]) bx(0.25, 0.25, 5.8, trel, LX * s, LY, -1.7);
  r.fachos = [];
  for (let i = 0; i < T.luz; i++) {
    const x = -LX + 0.8 + i * (LX * 2 - 1.6) / (T.luz - 1), cor = i % 2 ? corEu : 0xb36bff;
    const fx = new THREE.Group(); fx.position.set(x, LY - 0.15, 1.2); scene.add(fx);
    bx(0.3, 0.3, 0.3, std(0x222028), 0, 0, 0, fx);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.3, LY, 16, 1, true), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.position.y = -LY / 2; fx.add(cone); r.fachos.push({ fx, f: i * 1.3 });
  }
  // troféu na frente do palco nas finais
  if (op.final) { const tg = new THREE.Group(); tg.position.set(0, H, 3.4); pg.parent.add(tg); peca(r, 'pedestal', tg, 0, 0, 0); peca(r, 'trofeu', tg, 0, 1.05, 0, 0, 1.6); r.trofeu = tg; }

  // arquibancada: degraus em volta (torno) e a torcida em instâncias
  const zc = -1, R0 = 10.5, PASSO = 0.95, SUB = 0.5, A = T.arco, perfil = [new THREE.Vector2(R0 - 0.6, 0)];
  for (let j = 0; j < T.fil; j++) { const y = 0.35 + j * SUB; perfil.push(new THREE.Vector2(R0 - 0.6 + j * PASSO, y), new THREE.Vector2(R0 - 0.6 + (j + 1) * PASSO, y)); }
  perfil.push(new THREE.Vector2(R0 - 0.6 + T.fil * PASSO, 0));
  const arq = new THREE.Mesh(new THREE.LatheGeometry(perfil, 48, -A, 2 * A), std(0x1a1624, { side: THREE.DoubleSide, roughness: 0.9 }));
  arq.position.z = zc; scene.add(arq);
  for (let j = 0; j < T.fil; j += 3) {                                 // faixa de LED na beira de alguns degraus
    const rr = R0 - 0.6 + j * PASSO, led = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.03, 4, 64, 2 * A), brilha(j % 2 ? corEu : 0xb36bff));
    led.rotation.set(Math.PI / 2, 0, Math.PI / 2 - A); led.position.set(0, 0.36 + j * SUB, zc); scene.add(led);
  }
  if (n >= 3) {                                                       // torres de refletor atrás da arquibancada (Supercopa e Mundial)
    const Rt = R0 + T.fil * PASSO + 1.2, alto = 0.35 + T.fil * SUB + 6;
    for (const a of [-A * 0.95, -A * 0.35, A * 0.35, A * 0.95]) {
      const x = Math.sin(a) * Rt, z = zc + Math.cos(a) * Rt, tg = new THREE.Group(); tg.position.set(x, 0, z); tg.rotation.y = a + Math.PI; scene.add(tg);
      bx(0.35, alto, 0.35, trel, 0, alto / 2, 0, tg);
      bx(2.6, 1.3, 0.3, std(0x222028), 0, alto + 0.5, 0, tg);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) bx(0.7, 0.45, 0.05, brilha(0xfff6e0), -0.85 + i * 0.85, alto + 0.25 + j * 0.55, 0.18, tg);
    }
  }
  const outras = [0x2b2838, 0xe5e7eb, 0x1f2937, 0x9ca3af, 0x0f766e];
  for (let j = 0; j < T.fil; j++) {
    const rr = R0 - 0.6 + (j + 0.5) * PASSO, y = 0.35 + j * SUB, qt = Math.floor(2 * A * rr / 0.62);
    for (let k = 0; k < qt; k++) {
      const a = -A + (k + 0.5) * 2 * A / qt + (Math.random() - 0.5) * 0.02;
      if (Math.random() < 0.06) continue;                              // lugar vazio
      const lado = a > A * 0.45 ? 1 : 0, u = Math.random();
      const cam = lado ? (u < 0.6 ? corRiv : u < 0.85 ? corEu : outras[k % 5]) : (u < 0.62 ? corEu : u < 0.75 ? corRiv : outras[k % 5]);
      r.fas.push({ a, x: Math.sin(a) * rr, y, z: zc + Math.cos(a) * rr, rot: a + Math.PI, lado, band: Math.random() < 0.045, ph: Math.random() * 7, v: 4 + Math.random() * 3, cam, pele: PELES[(k * 7 + j * 3) % PELES.length], bast: Math.random() < 0.18 });
    }
  }
  const NF = r.fas.length, d = new THREE.Object3D();
  r.iCorpo = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.17, 0.36, 2, 6), std(0xffffff), NF);
  r.iCab = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), std(0xffffff), NF);
  const nb = r.fas.filter(f => f.bast).length;
  r.iBast = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.28, 0.05), brilha(0xffffff), Math.max(1, nb));
  const cc = new THREE.Color();
  let ib = 0;
  r.fas.forEach((f, i) => {
    r.iCorpo.setColorAt(i, cc.setHex(f.cam)); r.iCab.setColorAt(i, cc.setHex(f.pele));
    if (f.bast) { f.ib = ib; r.iBast.setColorAt(ib++, cc.setHex(f.lado ? corRiv : (ib % 3 ? corEu : 0xb36bff))); }
  });
  const nbd = r.fas.filter(f => f.band).length, gb = new THREE.PlaneGeometry(0.62, 0.4); gb.translate(0.31, 0, 0);
  r.iBand = new THREE.InstancedMesh(gb, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.8 }), Math.max(1, nbd));
  r.iMastro = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 4), std(0xd9d6e0), Math.max(1, nbd));
  let ibd = 0; r.fas.forEach(f => { if (f.band) { f.ibd = ibd; r.iBand.setColorAt(ibd++, cc.setHex(f.lado ? corRiv : corEu)); } });
  for (const m of [r.iCorpo, r.iCab, r.iBast, r.iBand, r.iMastro]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; scene.add(m); }
  r.dummy = d;
  // confete (só aparece na vitória)
  const NC = 500, pc = new Float32Array(NC * 3), cc2 = new Float32Array(NC * 3), paleta = [new THREE.Color(corEu), new THREE.Color(0xb36bff), new THREE.Color(0xffffff), new THREE.Color(0xfbbf24)];
  r.confV = new Float32Array(NC);
  for (let i = 0; i < NC; i++) { const c = paleta[i % 4]; cc2.set([c.r, c.g, c.b], i * 3); }
  const gcf = new THREE.BufferGeometry(); gcf.setAttribute('position', new THREE.BufferAttribute(pc, 3)); gcf.setAttribute('color', new THREE.BufferAttribute(cc2, 3));
  r.conf = new THREE.Points(gcf, new THREE.PointsMaterial({ size: 0.14, vertexColors: true })); r.conf.visible = false; r.conf.frustumCulled = false; scene.add(r.conf);
  // jatos de fogo na beira do palco (ponto do seu time) e fogos de artifício no céu (começo e vitória)
  r.jatos = [];
  const fogo = new THREE.ConeGeometry(0.45, 3.6, 10, 1, true); fogo.translate(0, 1.8, 0); fogo.rotateX(Math.PI); fogo.translate(0, 3.6, 0);   // bico fino embaixo, abre em cima
  for (const x of n >= 2 ? [-6.2, -4.2, 4.2, 6.2] : [-6.2, 6.2]) {
    bx(0.4, 0.25, 0.4, std(0x222028), x, H + 0.12, 3.9);
    const cha = new THREE.Mesh(fogo, new THREE.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    cha.position.set(x, H + 0.25, 3.9); cha.scale.set(1, 0.001, 1); cha.visible = false; scene.add(cha);
    const nucleo = new THREE.Mesh(fogo, new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    nucleo.scale.set(0.45, 0.8, 0.45); cha.add(nucleo);
    r.jatos.push({ cha, t0: -9 });
  }
  r.luzFogo = new THREE.PointLight(0xffa23a, 0, 16, 1.5); r.luzFogo.position.set(0, H + 2.5, 4.5); scene.add(r.luzFogo);
  r.fogos = [];
  for (let k = 0; k < 6; k++) {
    const NP = 140, g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
    const pt = new THREE.Points(g2, new THREE.PointsMaterial({ size: 0.75, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    pt.frustumCulled = false; scene.add(pt); r.fogos.push({ pt, vel: new Float32Array(NP * 3), t0: -9 });
  }
  r.coresFogo = [corEu, 0xb36bff, 0xffffff, 0xfbbf24, 0x22e07a];

  // os 10 jogadores de uniforme e o CEO na beira do palco
  // entrada: cada um sobe pela lateral do palco, anda por trás das cadeiras e senta (um atrás do outro)
  const poe = (pe, v, cor, i, s) => {
    const p = pessoa(r); pinta(p, Object.assign({ c: 'joga' }, pe), { corOrg: cor });
    tingeTex(p.mats.Camiseta, 'Camiseta', corDe(cor));                 // uniforme do time
    v.obj.add(p.o); p.nick = pe.nick; p.lado = s < 0 ? 0 : 1; p.vaga = v;
    if (op.entrada === false) { p.digita = true; return p; }
    scene.updateMatrixWorld(true);
    const ate = v.obj.getWorldPosition(new THREE.Vector3());
    p.entra = { t: 1.2 + i * 0.7 + (s > 0 ? 0.35 : 0), pts: [new THREE.Vector3(6.9 * s, H, 3.6), new THREE.Vector3(3.75 * s, H, 3.6), new THREE.Vector3(3.75 * s, H, ate.z), ate.clone()] };
    p.o.visible = false; return p;
  };
  op.eu.gente.slice(0, 5).forEach((pe, i) => poe(pe, mEu.vagas[i], op.eu.cor, i, -1));
  op.riv.gente.slice(0, 5).forEach((pe, i) => poe(pe, mRiv.vagas[i], op.riv.cor, i, 1));
  if (op.entrada !== false) { r.festa = [0.8, 0.6]; r.modo = 'medio'; r.ateModo = 7; r.proxFogo = 1.5; }
  const c = pessoa(r); pinta(c, { ceo: true }, { corCamiseta: op.corCeo }); deita(c, true); c.deitado = false; c.ceoPalco = true;
  c.o.position.set(-4.6, 0, 5.2); c.o.rotation.y = 0.35; scene.add(c.o);

  const timer = r.timer = new THREE.Timer(); timer.connect(document);
  let quadro = 0;
  renderer.setAnimationLoop(() => {
    timer.update();
    if (!r.op.ativo || !r.op.ativo()) return;
    const dt = Math.min(Math.max(timer.getDelta(), 0), 0.1); r.t += dt; const t = r.t;
    for (const p of r.gente) {
      if (p.entra && t >= p.entra.t) { p.o.visible = true; p.anda = { pts: p.entra.pts, i: 0, u: 0 }; p.entra = null; p.aSent?.stop(); p.aPar?.play(); posAnda(p); }
      if (!p.o.visible) continue;
      desmexe(p); p.mixer.update(dt);
      if (p.anda) { passoAnda(p, dt, t); if (!p.anda) p.digita = true; continue; }
      if (p.reage) passoReage(p, t); else if (p.o.position.y) p.o.position.y = 0;
      mexe(p, 'Spine02', Math.sin(t * 1.6 + p.fase) * 0.015, 0, 0);
      if (p.digita && !p.reage) { mexe(p, 'L_Hand', Math.max(0, Math.sin(t * 14 + p.fase)) * 0.12, 0, 0); mexe(p, 'R_Hand', 0, 0, Math.sin(t * 3.1 + p.fase) * 0.08); }
    }
    // torcida: pula mais quando o seu lado faz ponto
    r.festa[0] *= Math.exp(-dt * 0.45); r.festa[1] *= Math.exp(-dt * 0.45);
    // ola: de vez em quando uma onda corre a arquibancada de ponta a ponta
    if (t > (r.proxOla ??= 14)) { r.ola = t; r.proxOla = t + 22 + Math.random() * 14; somPalmas(r, 3); }
    const oc = r.ola != null && t - r.ola < 5 ? -T.arco * 1.2 + (t - r.ola) / 5 * T.arco * 2.4 : null;
    let ib2 = 0;
    for (let i = 0; i < r.fas.length; i++) {
      const f = r.fas[i], amp = 0.03 + (r.festa[f.lado] + (r.vitoria && !f.lado ? 0.8 : 0)) * 0.32;
      let pulo = Math.max(0, Math.sin(t * f.v + f.ph)) * amp;
      if (oc != null) { const q = (f.a - oc) / 0.13; pulo += 0.5 * Math.exp(-q * q); }
      d.position.set(f.x, f.y + 0.4 + pulo, f.z); d.rotation.set(0, f.rot, 0); d.updateMatrix(); r.iCorpo.setMatrixAt(i, d.matrix);
      d.position.y = f.y + 0.82 + pulo; d.updateMatrix(); r.iCab.setMatrixAt(i, d.matrix);
      if (f.bast) { d.position.y = f.y + 1.12 + pulo; d.rotation.set(0, f.rot, Math.sin(t * 2.2 + f.ph) * 0.5); d.updateMatrix(); r.iBast.setMatrixAt(ib2++, d.matrix); }
      if (f.band) {
        const bal = Math.sin(t * 1.8 + f.ph) * 0.55;
        d.position.set(f.x, f.y + 1.25 + pulo, f.z); d.rotation.set(0, f.rot, bal * 0.5); d.updateMatrix(); r.iMastro.setMatrixAt(f.ibd, d.matrix);
        d.position.y = f.y + 1.55 + pulo; d.rotation.set(0, f.rot + bal + Math.PI / 2, 0); d.updateMatrix(); r.iBand.setMatrixAt(f.ibd, d.matrix);
      }
    }
    r.iCorpo.instanceMatrix.needsUpdate = r.iCab.instanceMatrix.needsUpdate = r.iBast.instanceMatrix.needsUpdate = r.iBand.instanceMatrix.needsUpdate = r.iMastro.instanceMatrix.needsUpdate = true;
    // jatos de fogo
    let brilhoFogo = 0;
    for (const j of r.jatos) {
      const u = t - j.t0, on = u >= 0 && u < 1.1; j.cha.visible = on; if (!on) continue;
      const e = u < 0.15 ? u / 0.15 : Math.max(0, 1 - (u - 0.15) / 0.95);
      j.cha.scale.set(0.8 + 0.4 * e + Math.random() * 0.08, Math.max(0.001, e * (0.9 + Math.random() * 0.2)), 0.8 + 0.4 * e); brilhoFogo = Math.max(brilhoFogo, e);
    }
    r.luzFogo.intensity = brilhoFogo * 60;
    // fogos de artifício
    if (r.proxFogo != null && t > r.proxFogo) { soltaFogo(r); r.proxFogo = r.fogosAte && t < r.fogosAte ? t + 0.45 + Math.random() * 0.5 : r.fogosAte == null && t < 6 ? t + 0.9 : null; }
    for (const fg of r.fogos) {
      const u = t - fg.t0; if (u > 2.4) { fg.pt.material.opacity = 0; continue; }
      const a = fg.pt.geometry.attributes.position.array;
      for (let k = 0; k < a.length; k += 3) { a[k] += fg.vel[k] * dt; a[k + 1] += (fg.vel[k + 1] -= 3.2 * dt) * dt; a[k + 2] += fg.vel[k + 2] * dt; fg.vel[k] *= 0.985; fg.vel[k + 2] *= 0.985; }
      fg.pt.geometry.attributes.position.needsUpdate = true; fg.pt.material.opacity = Math.max(0, 1 - u / 2.4);
    }
    passoSom(r, dt);
    for (const fc of r.fachos) fc.fx.rotation.set(Math.sin(t * 0.6 + fc.f) * 0.35 + 0.25, 0, Math.cos(t * 0.45 + fc.f) * 0.3);
    if (r.trofeu) r.trofeu.rotation.y = t * 0.5;
    if (r.texMapa && (quadro++ % 3 === 0)) r.texMapa.needsUpdate = true;
    if (r.conf.visible) passoConfete(r, dt);
    // câmera: aberta na torcida, média no palco, perto do seu time quando ele faz ponto
    if (t > r.ateModo) { r.modo = r.modo === 'aberto' ? 'medio' : 'aberto'; r.ateModo = t + 9; }
    const alvo = poseCam(r, r.modo, Math.sin(t * 0.12) * 0.32);
    const k = Math.min(1, dt * 1.4);
    (r.camPos ??= _v2.clone()).lerp(_v2, k); (r.camAlvo ??= alvo.clone()).lerp(alvo, k);
    camera.position.copy(r.camPos); camera.lookAt(r.camAlvo);
    renderer.render(scene, camera);
  });
  r.pronto = true;
  ligaSom(r); if (op.entrada !== false) somGrito(r, 0.8);
  atualizaPalco(op.placar || [0, 0]);
}
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();
// enquadramento: devolve o alvo em _v1 e a posição em _v2
function poseCam(r, modo, ang) {
  const W = r.n, H = 0.7;
  const alvo = modo === 'nos' ? _v1.set(-2.7, H + 1.0, 0) : modo === 'aberto' ? _v1.set(0, H + 0.2, 0.6) : _v1.set(0, H + 1.2, -0.8);
  const fil = TAM_PALCO[W].fil;                     // aberto: atrás da última fileira, a torcida fica na frente da câmera
  const dist = modo === 'nos' ? 8.5 : modo === 'medio' ? 12.5 : 10.5 + fil * 0.95 + 2.9, alt = modo === 'nos' ? 5 : modo === 'medio' ? 6 : 0.35 + fil * 0.5 + 2.8;
  if (modo === 'nos') ang = 0.6;
  _v2.set(alvo.x + Math.sin(ang) * dist, alt, alvo.z + Math.cos(ang) * dist);
  return alvo;
}
function redimPalco(r) {
  const w = r.el.clientWidth || 600, h = r.el.clientHeight || Math.round(w * 0.5);
  r.renderer.setPixelRatio(Math.min(devicePixelRatio, PR_MAX())); r.renderer.setSize(w, h, false);
  r.renderer.domElement.style.width = '100%'; r.renderer.domElement.style.height = h + 'px';
  r.camera.aspect = w / h; r.camera.updateProjectionMatrix();
}
function desenhaPlacar(r) {
  const g = r.cvPlacar.getContext('2d'), o = r.op, hex = c => '#' + new THREE.Color(corDe(c)).getHexString();
  g.fillStyle = '#0d0b14'; g.fillRect(0, 0, 1024, 160);
  g.fillStyle = hex(o.eu.cor); g.fillRect(0, 0, 330, 160); g.fillStyle = hex(o.riv.cor); g.fillRect(694, 0, 330, 160);
  const tinta = c => { const k = new THREE.Color(corDe(c)); return 0.299 * k.r + 0.587 * k.g + 0.114 * k.b > 0.62 ? '#14111c' : '#ffffff'; };   // letra escura em cor clara
  g.font = '900 72px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = tinta(o.eu.cor); g.fillText((o.eu.sigla || '').toUpperCase(), 165, 84, 300);
  g.fillStyle = tinta(o.riv.cor); g.fillText((o.riv.sigla || '').toUpperCase(), 859, 84, 300);
  g.fillStyle = '#ffffff'; g.font = '900 104px system-ui, sans-serif'; g.fillText(`${r.placar[0]}  :  ${r.placar[1]}`, 512, 86);
  r.texPlacar.needsUpdate = true;
}
function soltaFogo(r) {
  const fg = r.fogos.find(f => r.t - f.t0 > 2.4) || r.fogos[0], a = fg.pt.geometry.attributes.position.array, alto = 9 + r.n * 2.5;
  const cx = (Math.random() - 0.5) * (10 + r.n * 5), cy = alto + Math.random() * 4, cz = -3 + Math.random() * (6 + r.n * 2), vel = 4 + Math.random() * 2.5;
  for (let k = 0; k < a.length; k += 3) {
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, rr = Math.sqrt(1 - u * u);
    a[k] = cx; a[k + 1] = cy; a[k + 2] = cz; fg.vel[k] = rr * Math.cos(th) * vel; fg.vel[k + 1] = u * vel; fg.vel[k + 2] = rr * Math.sin(th) * vel;
  }
  fg.pt.material.color.setHex(r.coresFogo[Math.floor(Math.random() * r.coresFogo.length)]); fg.t0 = r.t;
  somEstouro(r);
}
// ---------------- som da torcida (gerado no navegador; o botão do cartão liga e desliga)
let SOM_PALCO = localStorage.getItem('cluchk_som') !== '0';
export function somPalco(on) { if (on != null) { SOM_PALCO = !!on; localStorage.setItem('cluchk_som', on ? '1' : '0'); if (RP) ligaSom(RP); } return SOM_PALCO; }
function ligaSom(r) {
  if (!SOM_PALCO) { if (r.som) r.som.mestre.gain.setTargetAtTime(0, r.som.ctx.currentTime, 0.1); return; }
  if (!r.som) {
    const ctx = new (window.AudioContext || window.webkitAudioContext)(), mestre = ctx.createGain(); mestre.gain.value = 0; mestre.connect(ctx.destination);
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
    let ult = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; ult = (ult + 0.04 * w) / 1.04; d[i] = ult * 3.2 + w * 0.12; }   // ruído marrom: murmúrio de gente
    const fonte = ctx.createBufferSource(); fonte.buffer = buf; fonte.loop = true;
    const banda = ctx.createBiquadFilter(); banda.type = 'bandpass'; banda.frequency.value = 650; banda.Q.value = 0.6;
    const base = ctx.createGain(); base.gain.value = 0.2; fonte.connect(banda).connect(base).connect(mestre); fonte.start();
    r.som = { ctx, mestre, base, buf };
    const destrava = () => ctx.resume(); document.addEventListener('pointerdown', destrava, { once: true }); ctx.resume();
  }
  r.som.mestre.gain.setTargetAtTime(0.5, r.som.ctx.currentTime, 0.3);
}
function passoSom(r, dt) {
  if (!r.som) return;
  const alvo = (0.12 + Math.max(r.festa[0], r.festa[1]) * 0.35 + (r.vitoria ? 0.25 : 0)) * (0.7 + r.n * 0.1);
  r.som.base.gain.setTargetAtTime(alvo, r.som.ctx.currentTime, 0.4);
}
function ruido(r, ini, dur, freq, q, vol, ataque = 0.02) {
  const s = r.som; if (!s || !SOM_PALCO) return; const c = s.ctx, t = c.currentTime + ini;
  const f = c.createBufferSource(); f.buffer = s.buf; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = freq; b.Q.value = q;
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + ataque); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  f.connect(b).connect(g).connect(s.mestre); f.start(t, Math.random()); f.stop(t + dur + 0.05);
}
function somGrito(r, forca) { ruido(r, 0, 2.6, 900, 0.5, 0.9 * forca * (0.7 + r.n * 0.1), 0.18); ruido(r, 0.05, 2.0, 2200, 0.8, 0.35 * forca, 0.2); }
function somPalmas(r, vezes) {            // "pá pá, pá-pá-pá" da torcida
  const ritmo = [0, 0.38, 0.95, 1.15, 1.35];
  for (let v = 0; v < vezes; v++) for (const x of ritmo) ruido(r, v * 1.9 + x, 0.14, 1500, 1.2, 0.5, 0.005);
}
function somEstouro(r) { ruido(r, 0, 0.5, 300, 0.7, 0.6, 0.004); ruido(r, 0.02, 1.1, 3500, 0.5, 0.12, 0.05); }
function somBuzina(r) {
  const s = r.som; if (!s || !SOM_PALCO) return; const c = s.ctx, t = c.currentTime;
  for (const [fq, ini] of [[233, 0], [233, 0.45], [311, 0.9]]) {
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fq; const g = c.createGain();
    g.gain.setValueAtTime(0, t + ini); g.gain.linearRampToValueAtTime(0.12, t + ini + 0.03); g.gain.setValueAtTime(0.12, t + ini + 0.32); g.gain.linearRampToValueAtTime(0, t + ini + 0.4);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; o.connect(lp).connect(g).connect(s.mestre); o.start(t + ini); o.stop(t + ini + 0.42);
  }
}
function passoConfete(r, dt) {
  const p = r.conf.geometry.attributes.position, a = p.array;
  for (let i = 0; i < r.confV.length; i++) {
    a[i * 3 + 1] -= r.confV[i] * dt; a[i * 3] += Math.sin(r.t * 2 + i) * dt * 0.4;
    if (a[i * 3 + 1] < 0.7) a[i * 3 + 1] = 9 + Math.random() * 3;
  }
  p.needsUpdate = true;
}
// placar novo: quem fez o ponto comemora; 7 = vitória (confete e torcida em festa)
export function atualizaPalco(placar) {
  const r = RP; if (!r || !r.pronto || !placar) return;
  const [a, b] = placar, [a0, b0] = r.placar;
  if (a === a0 && b === b0) return;
  r.placar = [a, b]; desenhaPlacar(r);
  if (a < a0 || b < b0) return;                                       // partida nova
  const lado = a > a0 ? 0 : 1; r.festa[lado] = 1;
  for (const p of r.gente) if (p.lado === lado || (lado === 0 && p.ceoPalco)) p.reage = { tipo: 'comemora', t0: r.t };
  if (lado === 0) { r.modo = 'nos'; r.ateModo = r.t + 4; r.jatos.forEach((j, i) => { j.t0 = r.t + i * 0.08; }); }
  somGrito(r, lado === 0 ? 1 : 0.55);
  if (a >= 7 && !r.vitoria) {
    r.vitoria = true; r.conf.visible = true; r.fogosAte = r.t + 14; r.proxFogo = r.t; somBuzina(r); somPalmas(r, 6);
    const p = r.conf.geometry.attributes.position.array;
    for (let i = 0; i < r.confV.length; i++) { p[i * 3] = (Math.random() - 0.5) * 18; p[i * 3 + 1] = 3 + Math.random() * 9; p[i * 3 + 2] = -5 + Math.random() * 16; r.confV[i] = 0.8 + Math.random() * 1.2; }
  }
}
export function desmontaPalco() {
  if (!RP) return;
  const r = RP; RP = null; r.vivo = false;
  if (r.som) { try { r.som.ctx.close(); } catch (e) {} r.som = null; }
  if (r.renderer) { r.renderer.setAnimationLoop(null); r.timer?.dispose(); r.ro?.disconnect(); }
  r.scene?.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) m.dispose?.(); });
  for (const t of r.tex) t.dispose();
  r.renderer?.dispose(); r.renderer?.domElement.remove();
}
export function fotoPalco(w = 1280, h = 720, modo = null) {
  const r = RP; if (!r || !r.pronto) return null;
  if (modo) { poseCam(r, modo, 0.2); r.camera.position.copy(_v2); r.camera.lookAt(_v1); }
  const c = r.renderer.domElement, ow = c.width, oh = c.height;
  r.renderer.setSize(w, h, false); r.camera.aspect = w / h; r.camera.updateProjectionMatrix(); r.renderer.render(r.scene, r.camera);
  const u = c.toDataURL('image/jpeg', 0.9); redimPalco(r); return u;
}
export const _r3d = () => R;   // só pra testes
