import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Marca } from '../core/tipos';
import { calcular } from '../core/calcular';
import { crearProyecto } from '../core/plantillas';
import { guardarMarca, leerMarca, marcaInicial } from '../estado/almacen';
import { generarHojas } from '../planos/paginas';
import { Lamina } from '../planos/HojaSvg';
import { volverDeAjustes } from './App';

const LADO_LOGO = 640;
const COLORES = ['#1b2a30', '#1b5fbf', '#23633f', '#8a4b14', '#9b1c31', '#5b3f8c'];

/** Reduce la imagen y la guarda como PNG o JPEG, que son los formatos que entiende el PDF. */
async function prepararLogo(f: File): Promise<NonNullable<Marca['logo']>> {
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let w = img.naturalWidth || 512;
    let h = img.naturalHeight || 512;
    const k = Math.min(1, LADO_LOGO / Math.max(w, h));
    w = Math.max(1, Math.round(w * k));
    h = Math.max(1, Math.round(h * k));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    const jpeg = f.type === 'image/jpeg';
    if (jpeg) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(img, 0, 0, w, h);
    return { src: c.toDataURL(jpeg ? 'image/jpeg' : 'image/png', 0.9), w, h };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Texto({ etiqueta, valor, alCambiar, ayuda, tipo = 'text', placeholder, auto }: { etiqueta: string; valor: string; alCambiar: (v: string) => void; ayuda?: string; tipo?: string; placeholder?: string; auto?: string }) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <input id={id} type={tipo} value={valor} placeholder={placeholder} autoComplete={auto} onChange={(e) => alCambiar(e.target.value)} />
      {ayuda && <p className="nota">{ayuda}</p>}
    </div>
  );
}

export function Ajustes() {
  const [m, setM] = useState(leerMarca);
  const [estado, setEstado] = useState<'guardado' | 'guardando' | 'error'>('guardado');
  const [aviso, setAviso] = useState('');
  const archivo = useRef<HTMLInputElement>(null);
  const primera = useRef(true);
  const poner = (k: keyof Marca, v: string) => setM((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    if (primera.current) { primera.current = false; return; }
    setEstado('guardando');
    const t = setTimeout(() => setEstado(guardarMarca(m) ? 'guardado' : 'error'), 300);
    return () => clearTimeout(t);
  }, [m]);

  const ejemplo = useMemo(() => calcular(crearProyecto('buro', 'Buró de ejemplo')), []);
  const hojas = useMemo(() => generarHojas({ ...ejemplo, proyecto: { ...ejemplo.proyecto, ficha: { cliente: 'Nombre del cliente', folio: 'F-0001', acabado: 'Laca mate', notas: '' } } }, m), [ejemplo, m]);
  const [vista, setVista] = useState(0);
  const hoja = hojas[vista === 0 ? 0 : hojas.findIndex((h) => h.seccion === 'Vistas')] ?? hojas[0];

  const subir = async (f?: File) => {
    if (!f) return;
    if (!/^image\/(png|jpeg|svg\+xml|webp|gif)$/.test(f.type)) { setAviso('Usa una imagen PNG, JPG, SVG o WebP.'); return; }
    try {
      const logo = await prepararLogo(f);
      if (logo.src.length > 1_500_000) { setAviso('La imagen es muy pesada aun reducida. Prueba con un PNG más sencillo o un JPG.'); return; }
      setAviso('');
      setM((s) => ({ ...s, logo }));
    } catch {
      setAviso('No se pudo leer la imagen. Prueba con otro archivo.');
    }
  };


  return (
    <div className="ajustes">
      <header className="barra">
        <a className="marca" href="#/" aria-label="Ir a tus proyectos"><svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M8 5v22h19v-7H15V5z" fill="currentColor" /></svg></a>
        <h1 className="titulo-barra">Ajustes del negocio</h1>
        <span className={`guardado ${estado}`} role="status">{estado === 'guardado' ? 'Guardado' : estado === 'guardando' ? 'Guardando...' : 'No se pudo guardar: el logo es muy pesado'}</span>
        <div className="acciones-barra">
          <button type="button" className="btn" onClick={volverDeAjustes}>Listo</button>
        </div>
      </header>
      <main className="ajustes-cuerpo">
        <div className="ajustes-forma">
          <p className="intro">Estos datos firman tus planos, el instructivo de armado y la ficha técnica. Se guardan en este navegador y se usan en todos tus proyectos.</p>

          <section className="tarjeta">
            <h2>Logo</h2>
            <div className="logo-fila">
              <div className={`logo-muestra${m.logo ? '' : ' vacio-logo'}`}>
                {m.logo ? <img src={m.logo.src} alt="Tu logo" /> : <span>Sin logo</span>}
              </div>
              <div className="logo-acciones">
                <button type="button" className="btn primario" onClick={() => archivo.current!.click()}>{m.logo ? 'Cambiar logo' : 'Subir logo'}</button>
                {m.logo && <button type="button" className="btn peligro" onClick={() => setM((s) => { const { logo: _, ...resto } = s; return resto; })}>Quitar</button>}
                <p className="nota">PNG con fondo transparente se ve mejor. También sirve JPG o SVG.</p>
                {aviso && <p className="nota error" role="alert">{aviso}</p>}
              </div>
              <input ref={archivo} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" hidden onChange={(e) => { void subir(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
          </section>

          <section className="tarjeta">
            <h2>Datos del negocio</h2>
            <Texto etiqueta="Nombre del negocio" valor={m.negocio} alCambiar={(v) => poner('negocio', v)} placeholder="Ej. Carpintería Hernández" auto="organization" />
            <div className="dos">
              <Texto etiqueta="Responsable" valor={m.responsable} alCambiar={(v) => poner('responsable', v)} placeholder="Tu nombre" auto="name" />
              <Texto etiqueta="Teléfono o WhatsApp" valor={m.telefono} alCambiar={(v) => poner('telefono', v)} tipo="tel" placeholder="55 1234 5678" auto="tel" />
            </div>
            <div className="dos">
              <Texto etiqueta="Correo" valor={m.correo} alCambiar={(v) => poner('correo', v)} tipo="email" placeholder="contacto@tunegocio.com" auto="email" />
              <Texto etiqueta="Sitio web o redes" valor={m.sitio} alCambiar={(v) => poner('sitio', v)} placeholder="@tunegocio" />
            </div>
            <Texto etiqueta="Dirección" valor={m.direccion} alCambiar={(v) => poner('direccion', v)} placeholder="Calle, número, colonia, ciudad" auto="street-address" />
          </section>

          <section className="tarjeta">
            <h2>Documentos</h2>
            <div className="campo">
              <span className="etiqueta-campo">Color de acento</span>
              <div className="colores" role="radiogroup" aria-label="Color de acento">
                {COLORES.map((c) => <button key={c} type="button" role="radio" aria-checked={m.color.toLowerCase() === c} aria-label={c} style={{ background: c }} onClick={() => poner('color', c)} />)}
                <label className="casilla">Otro <input type="color" value={m.color} onChange={(e) => poner('color', e.target.value)} /></label>
              </div>
              <p className="nota">Se usa en la línea del cajetín y en los títulos de la ficha técnica. Un color oscuro se imprime mejor.</p>
            </div>
            <Texto etiqueta="Leyenda al pie de cada hoja" valor={m.pie} alCambiar={(v) => poner('pie', v)} placeholder="Ej. Diseño propiedad de Carpintería Hernández. Prohibida su reproducción." />
            <button type="button" className="enlace" onClick={() => setM((s) => ({ ...marcaInicial(), logo: s.logo }))}>Borrar los datos escritos</button>
          </section>
        </div>

        <aside className="ajustes-vista" aria-label="Vista previa">
          <div className="fila-titulo">
            <h2>Así se ven tus documentos</h2>
            <div className="segmentos" role="group" aria-label="Hoja de muestra">
              <button type="button" aria-pressed={vista === 0} onClick={() => setVista(0)}>Ficha técnica</button>
              <button type="button" aria-pressed={vista === 1} onClick={() => setVista(1)}>Plano</button>
            </div>
          </div>
          {hoja && <div className="hoja" style={{ aspectRatio: `${hoja.w} / ${hoja.h}` }}><Lamina prims={hoja.prims} w={hoja.w} h={hoja.h} etiqueta={`Muestra: ${hoja.titulo}`} /></div>}
          <p className="nota">Muestra con un buró de ejemplo. El cliente, el folio y el acabado se escriben en cada proyecto, en Planos y armado.</p>
        </aside>
      </main>
    </div>
  );
}
