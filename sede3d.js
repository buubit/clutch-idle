// Sede 3D do Clutch Idle · etapa A: o quarto dos pais (DESIGN-QUARTO.md, PLANO-QUARTO-A.md).
// Módulo carregado só quando a Sede abre no quarto (import dinâmico no index.html).
// Regras: 3D liso (nunca pixelado), cabeça do CEO não mexe sozinha, móveis em 1,2x as fichas.
// Cama, estante, porta, janela, pôster e mural são CAIXAS PROVISÓRIAS (userData.provisorio)
// até as fichas A.1–A.5 (PLANO-3D.md) terem imagem aprovada e modelo feito.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const ESC = 1.2;                                   // móveis 1,2x as fichas (escolha dele, 15/12)
const SALA = { larg: 3.6, fundo: 3.6, alt: 3.0 };
const EST = { cadeiraZ: 0.124, mesaZ: 0.563, profMesa: 0.7 * ESC }; // tools3d/blender_ceo_sentado.py
const NOMES = { pc: 'PC · Mercado', porta: 'Porta · Mudar de casa', estante: 'Estante · Troféus', quadro: 'Mural · Agenda', cama: 'Seu quarto' };

let R = null;                                      // tudo da cena montada (null = desmontado)

export function pode3D() {
  if (innerWidth < 900) return false;
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; }
}

export async function monta(el, opc) {
  if (R) desmonta();
  const r = R = { el, opc, alvos: [], mats: {}, ossos: {}, mexidos: new Set(), hover: null, vivo: true };
  const renderer = r.renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'cena3d';
  el.appendChild(renderer.domElement);
  const dica = r.dica = document.createElement('div'); dica.className = 'dica3d'; el.appendChild(dica);
  const scene = r.scene = new THREE.Scene(); scene.background = new THREE.Color(0x14111c);
  const camera = r.camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 60);

  // luz
  scene.add(new THREE.HemisphereLight(0xe8e2ff, 0x2a2238, 1.1));
  const sol = new THREE.DirectionalLight(0xfff4e6, 2.0);
  sol.position.set(4, 7, 5); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 1, far: 20 });
  sol.shadow.bias = -0.0008; scene.add(sol);
  r.brilhoTela = new THREE.PointLight(0x9b6cff, 1.2, 2.5, 2); scene.add(r.brilhoTela);

  montaSala(r);
  montaProvisorios(r);
  await montaEstacao(r);
  if (!r.vivo) return;                              // desmontaram enquanto carregava

  // câmera: balança devagar; arrastar gira; clique sem arrastar = atalho
  r.alvo = new THREE.Vector3(-0.15, 0.95, -0.4);
  r.ang = 0.55; r.angManual = 0; r.tempoGiro = 0;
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

  r.ro = new ResizeObserver(() => redimensiona(r)); r.ro.observe(el); redimensiona(r);
  const timer = r.timer = new THREE.Timer(); timer.connect(document);
  let t = 0;
  renderer.setAnimationLoop(() => {
    timer.update();
    if (!r.opc.ativo || !r.opc.ativo()) return;     // só desenha com a Sede na tela
    const dt = Math.min(Math.max(timer.getDelta(), 0), 0.1); t += dt;
    desmexe(r); r.mixer.update(dt);
    mexe(r, 'Spine02', Math.sin(t * 1.6) * 0.015, 0, 0);          // respira
    mexe(r, 'L_Hand', Math.max(0, Math.sin(t * 14)) * 0.12, 0, 0); // digita (cabeça parada)
    mexe(r, 'R_Hand', 0, 0, Math.sin(t * 3.1) * 0.08);
    if (!baixo) r.tempoGiro += dt;
    let ang = 0.55 + Math.sin(r.tempoGiro * 0.12) * 0.4 + r.angManual;
    ang = Math.min(1.3, Math.max(-0.2, ang)); r.angManual = ang - 0.55 - Math.sin(r.tempoGiro * 0.12) * 0.4;
    camera.position.set(r.alvo.x + Math.sin(ang) * 5.5, 3.4, r.alvo.z + Math.cos(ang) * 5.5);
    camera.lookAt(r.alvo);
    renderer.render(scene, camera);
  });
}

export function atualiza(e) {
  if (!R) return;
  if (e.corCamiseta && R.mats.Camiseta) R.mats.Camiseta.color.set(e.corCamiseta);
  if (e.nivel && e.nivel !== R.nivel) aplicaNivel(R, e.nivel);
  if (e.noite != null) { R.vidro.color.setHex(e.noite ? 0x1c2448 : 0xa8d4ff); R.vidro.emissive.setHex(e.noite ? 0x0a0f24 : 0x3a5a80); }
  if (e.trofeus != null) R.trofeus.forEach((m, i) => { m.visible = i < e.trofeus; });
  if (e.podeMudar != null) R.portaBrilho.visible = e.podeMudar;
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
  if (r.renderer) { r.renderer.dispose(); r.renderer.forceContextLoss(); r.renderer.domElement.remove(); }
  r.dica?.remove();
}

export function clica(alvo) { if (R && R.opc.aoClicar) R.opc.aoClicar(alvo); }
export const montado = () => !!R;

// ---------------------------------------------------------------- sala
function montaSala(r) {
  const { larg: L, fundo: F, alt: A } = SALA, ESP = 0.12, sc = r.scene;
  r.matPiso = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  r.matParede = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  const borda = new THREE.MeshStandardMaterial({ color: 0x0f0d15, roughness: 1 });
  const piso = new THREE.Mesh(new THREE.BoxGeometry(L, ESP, F), [borda, borda, r.matPiso, borda, borda, borda]);
  piso.position.set(0, -ESP / 2, 0); piso.receiveShadow = true; sc.add(piso);
  const pf = new THREE.Mesh(new THREE.BoxGeometry(L + ESP, A, ESP), [borda, borda, borda, borda, r.matParede, borda]);
  pf.position.set(-ESP / 2, A / 2, -F / 2 - ESP / 2); pf.receiveShadow = true; sc.add(pf);
  const pl = new THREE.Mesh(new THREE.BoxGeometry(ESP, A, F), [r.matParede, borda, borda, borda, borda, borda]);
  pl.position.set(-L / 2 - ESP / 2, A / 2, 0); pl.receiveShadow = true; sc.add(pl);
  const rod = new THREE.MeshStandardMaterial({ color: 0x1b1824 });
  const a = new THREE.Mesh(new THREE.BoxGeometry(L, 0.08, 0.02), rod); a.position.set(0, 0.04, -F / 2 + 0.01); sc.add(a);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, F), rod); b.position.set(-L / 2 + 0.01, 0.04, 0); sc.add(b);
  // nível 2+: fita de LED roxa atrás da mesa · nível 3: LED no alto das paredes + tapete
  r.ledMesa = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.02), new THREE.MeshBasicMaterial({ color: 0xb36bff }));
  r.ledMesa.position.set(0.5, 0.95, -F / 2 + 0.02); sc.add(r.ledMesa);
  r.ledAlto = new THREE.Group(); sc.add(r.ledAlto);
  const mv = new THREE.MeshBasicMaterial({ color: 0x22e07a });
  const l1 = new THREE.Mesh(new THREE.BoxGeometry(L, 0.035, 0.03), mv); l1.position.set(0, A - 0.12, -F / 2 + 0.03); r.ledAlto.add(l1);
  const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, F), mv); l2.position.set(-L / 2 + 0.03, A - 0.12, 0); r.ledAlto.add(l2);
  const luz = new THREE.PointLight(0x5cff9e, 2, 5, 1.5); luz.position.set(-0.6, A - 0.4, -0.9); r.ledAlto.add(luz);
  r.tapete = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.015, 40), new THREE.MeshStandardMaterial({ color: 0x3b2463, roughness: 1 }));
  r.tapete.position.set(0.2, 0.008, 0.45); r.tapete.receiveShadow = true; sc.add(r.tapete);
  aplicaNivel(r, 1);
}

function texturaPiso() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  const tons = ['#8a6544', '#7d5b3c', '#946d49', '#82603f'];
  for (let i = 0; i < 8; i++) {
    g.fillStyle = tons[i % 4]; g.fillRect(0, i * 16, 128, 16);
    g.fillStyle = '#5e4330'; g.fillRect(0, i * 16 + 15, 128, 1); g.fillRect(((i * 37) % 112) + 8, i * 16, 1, 16);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.5, 2.5); return t;
}

// 1 = Quarto bagunçado · 2 = PC bom · 3 = Quarto gamer
function aplicaNivel(r, n) {
  r.nivel = n;
  r.matParede.color.setHex(n === 1 ? 0x8f8a99 : n === 2 ? 0x55467a : 0x2c2342);
  if (!r.matPiso.map) { r.matPiso.map = texturaPiso(); r.matPiso.needsUpdate = true; }
  r.ledMesa.visible = n >= 2; r.ledAlto.visible = n === 3; r.tapete.visible = n === 3;
  if (r.bagunca) r.bagunca.visible = n === 1;
  r.brilhoTela.intensity = n === 1 ? 0.8 : 1.6;
}

// ---------------------------------------------------------------- caixas provisórias (até as fichas A.1–A.5)
function caixa(w, h, d, cor, x, y, z, pai, op = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: cor, roughness: op.rough ?? 0.8, ...(op.mat || {}) }));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; pai.add(m); return m;
}
function alvo(r, nome, g) { g.userData.alvo = nome; g.userData.provisorio = true; r.alvos.push(g); r.scene.add(g); return g; }

function montaProvisorios(r) {
  const F = SALA.fundo, L = SALA.larg;
  // A.1 cama de solteiro (1,0 x 2,3 m), encostada na parede do lado
  const cama = alvo(r, 'cama', new THREE.Group());
  caixa(1.0, 0.3, 2.3, 0x7a5638, 0, 0.15, 0, cama);
  caixa(0.94, 0.22, 2.2, 0xeeeef2, 0, 0.41, 0, cama);
  caixa(0.6, 0.12, 0.35, 0xf6f6fa, 0, 0.57, -0.88, cama);
  const cob = caixa(0.98, 0.08, 1.3, 0x55506a, 0.03, 0.55, 0.42, cama); cob.rotation.z = 0.05;
  caixa(0.06, 0.7, 1.0, 0x6b4a30, 0, 0.35, -1.13, cama).rotation.y = Math.PI / 2;
  cama.position.set(-L / 2 + 0.52, 0, 0.55);
  // A.2 estante baixa (1,1 x 1,3 x 0,4) com troféus que aparecem conforme a ORG ganha
  const est = alvo(r, 'estante', new THREE.Group());
  const mad = 0x6b4a30;
  caixa(0.4, 1.3, 0.04, mad, 0, 0.65, -0.53, est); caixa(0.4, 1.3, 0.04, mad, 0, 0.65, 0.53, est);
  caixa(0.04, 1.3, 1.1, 0x5a3e28, -0.18, 0.65, 0, est);
  for (const y of [0.02, 0.45, 0.88, 1.28]) caixa(0.4, 0.04, 1.06, mad, 0, y, 0, est);
  r.trofeus = [];
  const corT = [0xf2c94c, 0xa855f7, 0x22c55e, 0xd9d9e0, 0xf2c94c, 0xa855f7];
  corT.forEach((c, i) => {
    const t = new THREE.Group();
    caixa(0.1, 0.04, 0.1, 0x2a2338, 0, 0.02, 0, t);
    caixa(0.05, 0.14, 0.05, c, 0, 0.11, 0, t, { rough: 0.3, mat: { metalness: 0.6 } });
    caixa(0.1, 0.05, 0.1, c, 0, 0.2, 0, t, { rough: 0.3, mat: { metalness: 0.6 } });
    t.position.set(0, i < 3 ? 0.47 : 0.9, -0.3 + (i % 3) * 0.3); t.visible = false; est.add(t); r.trofeus.push(t);
  });
  caixa(0.28, 0.2, 0.22, 0x3b82f6, 0, 1.4, -0.3, est); caixa(0.26, 0.16, 0.2, 0x22c55e, 0, 1.38, 0.05, est); // caixas de jogo
  est.position.set(-L / 2 + 0.22, 0, -1.15);
  // A.3 porta (0,9 x 2,4) na parede do fundo + brilho verde quando dá pra pagar uma gamehouse
  const porta = alvo(r, 'porta', new THREE.Group());
  caixa(1.04, 2.5, 0.06, 0xe7e2d6, 0, 1.25, 0, porta);
  caixa(0.9, 2.4, 0.05, 0xc49a6c, 0, 1.2, 0.04, porta);
  caixa(0.06, 0.06, 0.06, 0xd9d9e0, 0.34, 1.05, 0.09, porta, { rough: 0.3, mat: { metalness: 0.8 } });
  caixa(0.3, 0.42, 0.06, 0x2f2b3a, -0.05, 1.75, 0.08, porta);          // moletom no gancho
  r.portaBrilho = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.56, 0.02), new THREE.MeshBasicMaterial({ color: 0x22e07a, transparent: true, opacity: 0.35 }));
  r.portaBrilho.position.set(0, 1.28, -0.01); r.portaBrilho.visible = false; porta.add(r.portaBrilho);
  porta.position.set(-0.95, 0, -F / 2 + 0.03);
  // A.4 janela com cortina roxa, acima da cama (vidro muda de dia pra noite)
  const jan = new THREE.Group(); r.scene.add(jan);
  caixa(0.06, 1.1, 1.2, 0xf4f4f6, 0, 0, 0, jan);
  r.vidro = new THREE.MeshStandardMaterial({ color: 0xa8d4ff, emissive: 0x3a5a80, roughness: 0.2 });
  const vid = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.96, 1.06), r.vidro); vid.position.x = 0.03; jan.add(vid);
  caixa(0.04, 0.96, 0.03, 0xf4f4f6, 0.05, 0, 0, jan);
  caixa(0.08, 1.15, 0.22, 0x7c3aed, 0.07, 0.03, -0.66, jan); caixa(0.08, 1.15, 0.22, 0x7c3aed, 0.07, 0.03, 0.66, jan);
  caixa(0.14, 0.16, 0.14, 0x22c55e, 0.1, -0.47, 0.35, jan);
  jan.position.set(-L / 2 + 0.03, 1.65, 0.55);
  // A.5 pôster de jogo (arte própria, sem marca) acima da mesa
  const cvp = document.createElement('canvas'); cvp.width = 96; cvp.height = 136; const g = cvp.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 96, 136); gr.addColorStop(0, '#3b1d6e'); gr.addColorStop(1, '#0f5132');
  g.fillStyle = gr; g.fillRect(0, 0, 96, 136);
  g.fillStyle = '#a855f7'; g.beginPath(); g.arc(48, 52, 26, 0, 7); g.fill();
  g.fillStyle = '#14111c'; g.beginPath(); g.arc(48, 46, 12, 0, 7); g.fill(); g.fillRect(30, 60, 36, 40);
  g.strokeStyle = '#22e07a'; g.lineWidth = 4; g.beginPath(); g.arc(48, 46, 15, Math.PI, 0); g.stroke();
  const tp = new THREE.CanvasTexture(cvp); tp.colorSpace = THREE.SRGBColorSpace;
  const pos = new THREE.Group(); r.scene.add(pos);
  caixa(0.64, 0.89, 0.02, 0x14111c, 0, 0, 0, pos);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.85), new THREE.MeshStandardMaterial({ map: tp, roughness: 0.6 }));
  pl.position.z = 0.012; pos.add(pl); pos.position.set(0.95, 1.95, -F / 2 + 0.02); pos.userData.provisorio = true;
  // mural de cortiça (Agenda) na parede do lado, acima da estante
  const mur = alvo(r, 'quadro', new THREE.Group());
  caixa(0.04, 0.6, 0.85, 0xb98b5a, 0, 0, 0, mur);
  [[0xfde68a, -0.08, -0.2], [0xa5f3fc, 0.1, 0.05], [0xfbcfe8, -0.1, 0.25], [0xbbf7d0, 0.12, -0.25]].forEach(([c, y, z]) => caixa(0.01, 0.13, 0.13, c, 0.025, y, z, mur));
  mur.position.set(-L / 2 + 0.03, 1.95, -1.15);
  // bagunça do nível 1: roupa no chão e latinha
  r.bagunca = new THREE.Group(); r.scene.add(r.bagunca);
  caixa(0.4, 0.05, 0.3, 0x4b5563, -0.35, 0.025, 0.9, r.bagunca).rotation.y = 0.4;
  caixa(0.3, 0.04, 0.22, 0x9b2c2c, 0.6, 0.02, 1.1, r.bagunca).rotation.y = -0.7;
  const lata = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0x22c55e, metalness: 0.6, roughness: 0.3 }));
  lata.position.set(1.05, 0.06, -0.2); r.bagunca.add(lata);
}

// ---------------------------------------------------------------- estação (modelos aprovados) + CEO
async function montaEstacao(r) {
  const loader = new GLTFLoader();
  const carrega = arq => new Promise((ok, erro) => loader.load('arte/3d/' + arq, ok, undefined, erro));
  const [gCeo, gCad, gMesa, gKit] = await Promise.all(['ceo.glb', 'cadeira.glb', 'mesa.glb', 'kit.glb'].map(carrega));
  if (!r.vivo) return;
  const sombras = o => o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  const est = alvo(r, 'pc', new THREE.Group()); est.userData.provisorio = false;
  const ceo = gCeo.scene; sombras(ceo); est.add(ceo);
  const cad = gCad.scene; sombras(cad); cad.scale.setScalar(ESC); cad.position.z = EST.cadeiraZ; est.add(cad);
  const mesa = gMesa.scene; sombras(mesa); mesa.scale.setScalar(ESC); mesa.position.z = EST.mesaZ; mesa.rotation.y = Math.PI; est.add(mesa);
  const kit = gKit.scene; sombras(kit); kit.scale.setScalar(ESC); kit.position.set(0, 0.75 * ESC, EST.mesaZ); kit.rotation.y = Math.PI; est.add(kit);
  est.rotation.y = Math.PI;
  est.position.set(0.5, 0, -SALA.fundo / 2 + EST.mesaZ + EST.profMesa / 2 + 0.04);
  r.brilhoTela.position.set(est.position.x, 1.35, est.position.z - 0.55);
  r.mixer = new THREE.AnimationMixer(ceo);
  const sent = gCeo.animations.find(c => c.name === 'Sentado'); if (sent) r.mixer.clipAction(sent).play();
  ceo.traverse(o => {
    if (o.isBone) r.ossos[o.name] = o;
    if (o.isMesh) for (const m of [].concat(o.material)) if (m.name.startsWith('CEO_')) r.mats[m.name.slice(4)] = m;
  });
}

// ---------------------------------------------------------------- mexidinha (desfaz antes do mixer: senão soma e gira)
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
function desmexe(r) { for (const o of r.mexidos) { o.quaternion.multiply(o.userData.mexida.clone().invert()); o.userData.mexida.identity(); } }
function mexe(r, nome, x, y, z) {
  const o = r.ossos[nome]; if (!o) return;
  _q.setFromEuler(_e.set(x, y, z)); o.quaternion.multiply(_q);
  (o.userData.mexida ??= new THREE.Quaternion()).copy(_q); r.mexidos.add(o);
}

// ---------------------------------------------------------------- destaque e etiqueta do objeto sob o mouse
function marca(r, nome, e) {
  if (r.hover !== nome) {
    for (const g of r.alvos) {
      const on = g.userData.alvo === nome;
      g.traverse(m => { if (m.isMesh) for (const mt of [].concat(m.material)) if (mt.emissive && !mt.userData.base) mt.userData.base = mt.emissive.getHex(); });
      g.traverse(m => { if (m.isMesh) for (const mt of [].concat(m.material)) if (mt.emissive && mt !== r.vidro) mt.emissive.setHex(on ? 0x2a1650 : (mt.userData.base ?? 0)); });
    }
    r.hover = nome; r.renderer.domElement.style.cursor = nome ? 'pointer' : 'grab';
  }
  r.dica.textContent = nome ? NOMES[nome] : ''; r.dica.style.opacity = nome ? 1 : 0;
  if (nome && e) { const b = r.el.getBoundingClientRect(); r.dica.style.left = (e.clientX - b.left + 14) + 'px'; r.dica.style.top = (e.clientY - b.top + 10) + 'px'; }
}

function redimensiona(r) {
  const w = r.el.clientWidth || 600, h = Math.round(w * 0.56);
  r.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  r.renderer.setSize(w, h, false);
  r.renderer.domElement.style.width = '100%'; r.renderer.domElement.style.height = h + 'px';
  r.camera.aspect = w / h; r.camera.updateProjectionMatrix();
}
