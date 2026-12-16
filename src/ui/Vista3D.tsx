import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { acabadoDe, ubicarJaladeras } from '../core/accesorios';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Parte, Proyecto } from '../core/tipos';
import { explotar } from '../planos/vistas';

interface Props {
  proyecto: Proyecto;
  partes: Parte[];
  seleccion: string | null;
  conError: Set<string>;
  alSeleccionar: (piezaId: string | null) => void;
}

interface Escena { render: () => void; grupo: THREE.Group; camara: THREE.PerspectiveCamera; control: OrbitControls; piso: THREE.GridHelper; rayo: THREE.Raycaster }

export default function Vista3D({ proyecto: p, partes, seleccion, conError, alSeleccionar }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const escena = useRef<Escena | null>(null);
  const [separar, setSeparar] = useState(0);
  const [abrir, setAbrir] = useState(false);
  const [falla, setFalla] = useState(false);
  const elegir = useRef(alSeleccionar);
  elegir.current = alSeleccionar;

  useEffect(() => {
    const el = caja.current!;
    let r: THREE.WebGLRenderer;
    try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setFalla(true); return; }
    r.setPixelRatio(Math.min(2, window.devicePixelRatio));
    el.appendChild(r.domElement);
    const s = new THREE.Scene();
    const camara = new THREE.PerspectiveCamera(32, 1, 0.01, 100);
    const control = new OrbitControls(camara, r.domElement);
    control.maxPolarAngle = Math.PI * 0.55;
    const luz = new THREE.DirectionalLight('#ffffff', 2.1);
    luz.position.set(2, 4, 5);
    const luz2 = new THREE.DirectionalLight('#ffffff', 0.7);
    luz2.position.set(-4, 2, 1);
    const grupo = new THREE.Group();
    const piso = new THREE.GridHelper(4, 40, '#9fb0ae', '#cdd7d5');
    s.add(luz, luz2, new THREE.AmbientLight('#ffffff', 1.25), grupo, piso);
    let cuadro = 0;
    const render = () => { if (!cuadro) cuadro = requestAnimationFrame(() => { cuadro = 0; r.render(s, camara); }); };
    control.addEventListener('change', render);
    const medir = () => {
      if (!el.clientWidth || !el.clientHeight) return;
      r.setSize(el.clientWidth, el.clientHeight);
      camara.aspect = el.clientWidth / el.clientHeight;
      camara.updateProjectionMatrix();
      render();
    };
    const o = new ResizeObserver(medir);
    o.observe(el);
    const rayo = new THREE.Raycaster();
    let ini = [0, 0];
    const baja = (e: PointerEvent) => { ini = [e.clientX, e.clientY]; };
    const sube = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) > 5) return;
      const b = r.domElement.getBoundingClientRect();
      rayo.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), camara);
      const h = rayo.intersectObjects(grupo.children, true).find((i) => i.object instanceof THREE.Mesh);
      elegir.current((h?.object.userData.pieza as string | undefined) ?? null);
    };
    r.domElement.addEventListener('pointerdown', baja);
    r.domElement.addEventListener('pointerup', sube);
    escena.current = { render, grupo, camara, control, piso, rayo };
    medir();
    return () => { cancelAnimationFrame(cuadro); o.disconnect(); control.dispose(); limpiar(grupo); piso.dispose(); r.dispose(); r.domElement.remove(); escena.current = null; };
  }, []);

  const { ancho, alto, profundidad } = p.medidas;
  const encuadrar = () => {
    const e = escena.current;
    if (!e) return;
    const radio = Math.hypot(ancho, alto, profundidad) / 2000;
    const d = (radio / Math.sin((e.camara.fov * Math.PI) / 360)) * 1.15 / Math.min(1, e.camara.aspect);
    e.control.target.set(0, alto / 2000, 0);
    e.camara.position.set(d * 0.52, alto / 2000 + d * 0.36, d * 0.77);
    e.control.update();
    e.render();
  };
  useEffect(encuadrar, [ancho, alto, profundidad]);

  useEffect(() => {
    const e = escena.current;
    if (!e) return;
    limpiar(e.grupo);
    const metal = new THREE.MeshStandardMaterial({ color: acabadoDe(p).medio, metalness: 0.55, roughness: 0.28, emissive: acabadoDe(p).oscuro, emissiveIntensity: 0.15 });
    const jaladeras = ubicarJaladeras(partes, p);
    for (const a of partes) {
      if (!(a.caja.w > 0 && a.caja.h > 0 && a.caja.d > 0)) continue;
      const c = explotar(a, p.medidas, separar);
      const [w, h, d] = [c.w / 1000, c.h / 1000, c.d / 1000];
      const color = p.materiales.find((m) => m.id === a.materialId)?.color ?? '#cccccc';
      const geo = new THREE.BoxGeometry(w, h, d);
      const malla = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: conError.has(a.id) ? '#e0786e' : a.piezaId === seleccion ? '#6f9fe0' : color, roughness: 0.85,
      }));
      malla.userData.pieza = a.piezaId;
      malla.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: '#1b2a30', transparent: true, opacity: 0.55 })));
      const centro = new THREE.Vector3((c.x + c.w / 2 - ancho / 2) / 1000, (c.y + c.h / 2) / 1000, (c.z + c.d / 2 - profundidad / 2) / 1000);
      // Las jaladeras cuelgan de su frente: así se mueven al abrir o separar.
      for (const { caja: j, forma } of jaladeras.filter((x) => x.parteId === a.id)) {
        const g = forma === 'perilla'
          ? new THREE.CylinderGeometry(j.w / 2000, j.w / 2600, j.d / 1000, 28).rotateX(Math.PI / 2)
          : forma === 'barra'
            ? (j.h > j.w ? new THREE.CylinderGeometry(j.w / 2000, j.w / 2000, j.h / 1000, 16) : new THREE.CylinderGeometry(j.h / 2000, j.h / 2000, j.w / 1000, 16).rotateZ(Math.PI / 2))
            : new THREE.BoxGeometry(j.w / 1000, j.h / 1000, j.d / 1000);
        const m = new THREE.Mesh(g, metal);
        const sale = forma === 'barra' ? j.d - Math.min(j.w, j.h) / 2 : j.d / 2;
        m.position.set((j.x + j.w / 2 - (a.caja.x + a.caja.w / 2)) / 1000, (j.y + j.h / 2 - (a.caja.y + a.caja.h / 2)) / 1000, (a.caja.d / 2 + sale) / 1000);
        malla.add(m);
        if (forma === 'barra') {
          // Dos postes que unen la barra con el frente.
          const vertical = j.h > j.w;
          const largo = vertical ? j.h : j.w;
          for (const k of [-1, 1]) {
            const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, sale / 1000, 12).rotateX(Math.PI / 2), metal);
            const off = (k * (largo / 2 - 12)) / 1000;
            poste.position.set(m.position.x + (vertical ? 0 : off), m.position.y + (vertical ? off : 0), (a.caja.d / 2 + sale / 2) / 1000);
            malla.add(poste);
          }
        }
      }
      if (abrir && a.rol === 'puerta') {
        const q = p.piezas.find((z) => z.id === a.piezaId);
        const izq = q?.hojas === 2 ? a.id.endsWith(':izq') : q?.abre !== 'der';
        const eje = new THREE.Group();
        const lado = izq ? -w / 2 : w / 2;
        eje.position.set(centro.x + lado, centro.y, centro.z);
        malla.position.x = -lado;
        eje.rotation.y = izq ? -1.75 : 1.75;
        eje.add(malla);
        e.grupo.add(eje);
      } else {
        malla.position.copy(centro);
        if (abrir && a.grupo === 'cajon') malla.position.z += profundidad / 2200;
        e.grupo.add(malla);
      }
    }
    e.render();
  }, [partes, p, seleccion, conError, separar, abrir, ancho, profundidad]);

  if (falla) return <div className="lienzo tres-d"><p className="nota">Este navegador no puede mostrar la vista 3D. Las demás vistas y los planos funcionan igual.</p></div>;
  return (
    <div className="lienzo tres-d" ref={caja} role="group" aria-label="Vista 3D">
      <div className="controles-3d">
        <label>Separar piezas <input type="range" min={0} max={1} step={0.02} value={separar} onChange={(e) => setSeparar(Number(e.target.value))} /></label>
        {partes.some((a) => a.grupo !== 'estructura') && <label className="casilla"><input type="checkbox" checked={abrir} onChange={(e) => setAbrir(e.target.checked)} /> Abrir puertas y cajones</label>}
        <button type="button" onClick={encuadrar}>Centrar</button>
      </div>
    </div>
  );
}

function limpiar(g: THREE.Group) {
  g.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  g.clear();
}
