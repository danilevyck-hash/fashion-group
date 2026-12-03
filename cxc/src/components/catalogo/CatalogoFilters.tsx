"use client";

// Filtros del catálogo (búsqueda + chips + precio + orden), parametrizados por
// MARCA_THEME: opciones de género/categoría y clases vienen del tema, y el
// chip "2 bultos o más" + los campos de precio son feature (filtroBultos /
// filtroPrecio — ver lib/catalogo/filtros-extra).
//
// ── 💵 EL PRECIO SE ESCRIBE, YA NO SE ELIGE DE UN DESPLEGABLE (23-ago-2026) ──
//
// Daniel, textual: *"quita el dropdown del filtro de precio en los catalogos y
// pon opcion de filtro exacto"*, y sobre el segundo campo: *"me gusto el
// segundo campo de hasta, pero para facilidad del usuario siempre usara precio
// exacto, asi que el hasta automaticamente se ponga el precio que puso el
// usuario de desde para no hacer doble trabajo"*.
//
// De ahí sale el ESPEJO, que es el corazón de este control: hay dos campos
// («desde» y «hasta») pero se escribe UNO solo. Mientras nadie haya tocado
// «hasta» a mano, cada tecla de «desde» se copia ahí, y el filtro queda en
// precio EXACTO sin trabajo extra. Tocar «hasta» apaga el espejo (ahí la
// persona SÍ quiere un rango) y vaciarlo lo vuelve a encender.
//
// ── 🔴 LA FILA DE BOTONES DE PRECIO SE FUE. EL AVISO SE QUEDA (24-ago-2026) ──
//
// El 23-ago se había pintado, debajo de los campos, un botón por cada precio
// del catálogo (16 a la vista + "Ver los 41 precios" en Tommy). Daniel lo vio y
// lo retiró, textual: *"sí, pero no quiero botones de precios, solo escribirlo
// y ya, me explico?"*, y sobre cuántos precios mostrar en Tommy: *"ninguno"*.
// Así que acá quedan SOLO los dos campos donde se escribe.
//
// ⚠️ PERO EL AVISO DE "ESE PRECIO NO EXISTE" NO ES LA FILA DE BOTONES, Y SE
// QUEDA. Son dos cosas distintas y solo una la retiró Daniel:
//   · la fila de botones era permanente y ocupaba media pantalla de iPhone
//     antes del primer producto → se fue entera;
//   · el aviso es UNA línea de texto que aparece SOLO cuando el precio escrito
//     no existe en el catálogo → se queda.
// Sin él la pantalla parece rota: MEDIDO contra producción el 23-ago-2026,
// Tommy tiene $17.50 pero NO tiene $17, así que quien escribe "17" ve cero
// productos sin ninguna explicación. El aviso lo dice en español simple y
// ofrece la salida ("En este catálogo no hay nada a $17. Lo más cercano: $16 o
// $17.50."). Los precios reales que necesita salen de los productos que la
// pantalla YA tiene en memoria — ninguna consulta nueva, y el precio lo sigue
// mandando Switch.
//
// ── LOS CHIPS «OFERTA / NUEVO / PRÓXIMAMENTE» SE FUERON (14-ago-2026) ──
//
// Daniel, textual: *"eliminas filtros de reebok desde la raíz los de
// oferta/nuevo/proximamente"*. Medido contra producción: la columna `badge`
// está VACÍA en los 944 productos de las 4 marcas (products 284 · joybees 83 ·
// tommy 497 · calvin 80, las 944 en NULL), o sea que los 3 chips nunca
// devolvieron un solo resultado desde que existen. Se fue el chip, el
// filtrado, el tipo `SaleFilter`, el desplegable de celular y la bandera
// `features.saleFilter` que los encendía.
//
// ⚠️ La COLUMNA `badge` NO se borra, y el admin la sigue pudiendo escribir
// (`ProductosTarjetas` / `ProductosBatch` / `photoUpload.updateProductBadge`).
// De ella cuelga la PREVENTA (`is_preorder = badge === "proximamente"`), que
// es una función de negocio: ver el comentario en CatalogoVendedorPage.
//
// ── 📱 EN CELULAR Y iPAD LOS FILTROS SON DESPLEGABLES, NO UNA FILA QUE SE ARRASTRA ──
//
// Daniel, textual (30-jul-2026): *"en todo lo del iphone donde haya data como
// los filtros en los catalogos y hay que hacer scroll, mejor arreglarlo de otra
// manera, un drop down"*. Y después, viendo que a 834 px seguía arrastrándose:
// *"si, hazlo en ipad tambien"*.
//
// La fila de píldoras es un `overflow-x-auto`. Medido en el navegador con build
// y datos de producción, catálogo interno / público:
//
//   a 390 px (iPhone)          a 834 px (iPad vertical)
//   Tommy ..... 779 / 813 px    Tommy ..... 559 / 369 px
//   Reebok .... 642 / 674 px    Reebok .... 422 / 230 px
//   Joybees ... 138 / 158 px    Joybees ....... 0 /   0 px
//
// O sea: en Tommy, DIEZ opciones de filtro solo existían para quien adivinara
// que la fila se arrastra de costado. Este repo ya había pagado ese peaje una
// vez — el chip "2 bultos o más" se movió al principio de la fila el 26-jul
// justamente porque *"un filtro que no se ve no existe"*. Moverlo de lugar
// arreglaba UN chip; esto arregla la fila entera.
//
// La forma: **hasta `lg` (1024 px), un desplegable por grupo** — Género,
// Categoría, Estado — en una fila que ENVUELVE (`flex-wrap`), así que el
// arrastre horizontal es 0 px por construcción, no por que los chips hayan
// entrado justo. Cada disparador dice de qué filtro es Y qué está elegido
// ("Género: Women"), que es lo que la fila de píldoras no podía mostrar sin
// que uno la recorriera entera.
//
// ── 🖥️ Y DE `lg` PARA ARRIBA LA FILA DE PÍLDORAS TAMBIÉN ENVUELVE ────────────
//
// Daniel, tercer pedido: *"y si, hazlo en ipad horizontal tambien"*. A 1024 px
// (iPad horizontal) volvían las píldoras y volvía el arrastre.
//
// **Había dos salidas y las dos se midieron. La obvia PIERDE:**
//
//   1. Correr el corte a `xl` (1280). **Ni siquiera llega a 0** — medido, a
//      1280 px Tommy interno arrastra 113 px y a 1366 arrastra 27: ahí las
//      píldoras vuelven y vuelve el problema. Encima metería el desplegable en
//      laptops de 1280 lógicos, que Daniel no pidió cambiar.
//   2. Dejar el corte donde está y hacer que las píldoras ENTREN: `flex-wrap`.
//      Da 0 px **en TODOS los anchos**, incluidos los dos de laptop que la
//      salida 1 no arreglaba.
//
// Gana la 2 por número, no por gusto. **A 1440 no cambia nada y eso está
// medido, no supuesto**: ahí las píldoras ya entraban en una sola línea en las
// 3 marcas y las 2 vistas (0 px de arrastre, alto de la zona 163 px antes y
// después), y `flex-wrap` no mueve lo que ya cabe.
//
// El panel es `<DesplegableFlotante>` (portal a <body> + `position: fixed`), que
// es EL desplegable de la casa — un panel `absolute` acá lo recortaría el primer
// ancestro con overflow, y hay un candado (`__tests__/desplegables-flotan`) que
// pone el build rojo si alguien escribe uno nuevo.

import { ArrowUpDown } from "lucide-react";
import { CATALOGO_ORDEN_GENERO_2026_12, opcionesDeOrden } from "@/lib/ui/catalogo-orden-genero-2026-12";
import { ORDEN_ICONO_DE_LINEA } from "@/lib/ui/revision-110-vivo";
import { BuscadorConFiltros, RenglonInterruptor, SeccionHoja, filtrosPuestos, type FiltroDeLaHoja, type FiltroPuesto } from "@/components/filtros/FiltroA";
import FiltrarCelular from "./FiltrarCelular";
import { FILTRO_A_2026_11 } from "@/lib/ui/revision-110-2026-11";
import { useRef, useState, type ReactNode } from "react";
import { getMarcaTheme, type MarcaUiKey } from "@/lib/catalogo/marcas-ui";
import {
  BULTOS_CHIP_LABEL, PRECIO_VACIO, mensajeFiltroPrecio,
  type FiltroPrecio,
} from "@/lib/catalogo/filtros-extra";
import DesplegableFlotante from "@/components/ui/DesplegableFlotante";
import FiltroPrecioChip from "./FiltroPrecioChip";
import ChipFiltro from "./ChipFiltro";
import { vidrioSobre } from "@/lib/ui/vidrio";
import { grupoTieneOpciones, type OpcionFiltro } from "@/lib/catalogo/filtros-derivados";
import { CATALOGO_FILTRO_2026_11, CATALOGO_ORDEN_CELULAR, FILA_QUE_SE_DESLIZA, cuantosFiltrosPuestos, textoBotonFiltros } from "@/lib/catalogo/orden-celular";
import { clasesBarraFiltros, textoOrdenCorto } from "@/lib/catalogo/catalogos-2026-10";
import { CHIP_V4 } from "@/lib/catalogo/catalogos-2026-10-b";

interface FiltroDesplegableProps {
  /** Nombre del grupo, tal cual se lee en el botón: "Género", "Categoría"… */
  etiqueta: string;
  valor: string;
  opciones: { value: string; label: string }[];
  onChange: (v: string) => void;
  /** Clases del tema de la marca para el estado encendido/apagado. */
  chipActive: string;
  chipInactive: string;
  /** Propuesta estilo Apple: sin nada elegido dice solo «Género», no
   *  «Género: Todos» (así los tres entran en una fila del celular). */
  compacto?: boolean;
  /** v4 (`CATALOGOS_APPLE_2026_10_B`): el chip compacto (`ChipFiltro`), que
   *  dice lo elegido («Women ▾») en vez de «Género: Women». */
  chip?: boolean;
}

/**
 * Un grupo de filtros del catálogo, en celular: botón + lista flotante.
 *
 * El botón muestra "<Etiqueta>: <elegido>" y se pinta como chip encendido
 * cuando hay algo elegido, así que el estado se lee sin abrirlo. La lista vive
 * en `<DesplegableFlotante>`: **cuando está cerrada no existe en el DOM**, que
 * es lo que hace que duplicar el control (píldoras en escritorio + desplegable
 * en celular) no duplique opciones ni etiquetas para nadie.
 */
/**
 * Desplegable de un filtro. Se EXPORTA para que la pantalla de administrar use
 * exactamente el mismo control que el catálogo público: son la misma pregunta
 * ("¿de qué género?", "¿de qué categoría?") y dos implementaciones distintas
 * terminarían dando dos listas de opciones distintas.
 */
export function FiltroDesplegable({
  etiqueta, valor, opciones, onChange, chipActive, chipInactive, compacto = false, chip = false,
}: FiltroDesplegableProps) {
  const [abierto, setAbierto] = useState(false);
  const anclaRef = useRef<HTMLButtonElement>(null);
  const elegida = opciones.find(o => o.value === valor);
  const activo = !!valor;

  return (
    <>
      {chip ? (
      <ChipFiltro
        ref={anclaRef}
        onClick={() => setAbierto(a => !a)}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        activo={activo}
        chipActive={chipActive}
        chipInactive={chipInactive}
        conFlecha
      >
        {activo ? (elegida?.label ?? etiqueta) : etiqueta}
      </ChipFiltro>
      ) : (
      <button
        ref={anclaRef}
        type="button"
        onClick={() => setAbierto(a => !a)}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium transition whitespace-nowrap min-h-[44px] ${
          activo ? chipActive : chipInactive
        }`}
      >
        <span>{compacto && !activo ? etiqueta : `${etiqueta}: ${elegida?.label ?? opciones[0]?.label ?? "Todos"}`}</span>
        <svg className="w-3 h-3 shrink-0 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      )}

      <DesplegableFlotante
        abierto={abierto}
        anclaRef={anclaRef}
        onCerrar={() => setAbierto(false)}
        marca={`catalogo-filtro-${etiqueta.toLowerCase()}`}
        role="listbox"
        aria-label={etiqueta}
        anchoMinimo={200}
        className={vidrioSobre("bg-white rounded-xl border border-black/10 shadow-lg py-1")}
      >
        {opciones.map(o => (
          <button
            key={o.value || "todos"}
            type="button"
            role="option"
            aria-selected={o.value === valor}
            onClick={() => { onChange(o.value); setAbierto(false); }}
            className={`w-full min-h-[44px] px-4 flex items-center justify-between gap-2 text-left text-sm transition hover:bg-black/5 ${
              o.value === valor ? "font-semibold" : "text-gray-700"
            }`}
          >
            <span>{o.label}</span>
            {o.value === valor && (
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            )}
          </button>
        ))}
      </DesplegableFlotante>
    </>
  );
}

interface FiltroPrecioExactoProps {
  precio: FiltroPrecio;
  onChange: (precio: FiltroPrecio) => void;
  /**
   * Precios que existen en el catálogo, de menor a mayor y sin repetir.
   *
   * ⚠️ Ya NO se pintan: desde el 24-ago-2026 no hay fila de botones de precio.
   * Entran solo para que el aviso pueda decir cuál es el precio real más
   * cercano al que se escribió — sin ellos el aviso no tendría qué ofrecer.
   */
  precios: number[];
  chipLabel: string;
  chipInactive: string;
}

/**
 * Filtro de precio: DOS campos, pero el caso normal es escribir UNO.
 *
 * 🔴 EL ESPEJO. `espejo` arranca encendido y copia «desde» en «hasta» en cada
 * tecla, así que escribir 25 filtra el precio EXACTO 25 sin tocar el segundo
 * campo — que es lo que pidió Daniel para no hacer doble trabajo. Se apaga en
 * cuanto alguien escribe algo en «hasta» (ahí quiere un rango de verdad) y se
 * vuelve a encender al vaciarlo. El estado del espejo vive ACÁ y no en la URL:
 * es una intención de tecleo, no un filtro — lo que se comparte por link son
 * los dos números, que es lo que el otro necesita para ver lo mismo.
 *
 * Los campos son `type="text"` a propósito: `type="number"` descarta `$30` y
 * `30,00` sin decir por qué, y esos son los dos formatos que de verdad se
 * teclean. `inputMode="decimal"` igual saca el teclado numérico en el celular,
 * y `parsePrecio` limpia el resto.
 */
export function FiltroPrecioExacto({
  precio, onChange, precios, chipLabel, chipInactive,
}: FiltroPrecioExactoProps) {
  // Si el filtro llega con «hasta» escrito (un link compartido con rango), el
  // espejo nace apagado: copiarle encima el «desde» le rompería el link a quien
  // lo abrió.
  const [espejo, setEspejo] = useState(() => !precio.hasta.trim());

  // `placeholder:text-black/25`: con el color del chip, el "0.00" de ejemplo se
  // leía como un precio YA puesto y hacía dudar de si el filtro estaba activo.
  const campo = `${chipInactive} w-24 min-h-[44px] rounded-lg px-3 text-sm tabular-nums outline-none transition placeholder:text-black/25`;
  const suave = "text-xs text-black/50";

  function cambiarDesde(v: string) {
    onChange({ desde: v, hasta: espejo ? v : precio.hasta });
  }

  function cambiarHasta(v: string) {
    // Vaciar «hasta» reactiva el espejo: es la forma de volver al precio exacto
    // sin tener que adivinar que hay que reescribir el «desde».
    setEspejo(v.trim() === "");
    onChange({ desde: precio.desde, hasta: v });
  }

  function quitar() {
    setEspejo(true);
    onChange(PRECIO_VACIO);
  }

  const hayAlgo = !!(precio.desde.trim() || precio.hasta.trim());
  // 🔴 Los precios reales NO se pintan (Daniel, 24-ago-2026: *"no quiero
  // botones de precios, solo escribirlo y ya"*). Se usan para UNA sola cosa:
  // que el aviso de abajo pueda decir el precio más cercano al escrito.
  const aviso = mensajeFiltroPrecio(precio.desde, precio.hasta, precios);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={chipLabel}>Precio</span>
        <label className="flex items-center gap-1.5">
          <span className={suave}>desde</span>
          <input
            value={precio.desde}
            onChange={e => cambiarDesde(e.target.value)}
            inputMode="decimal"
            type="text"
            placeholder="0.00"
            aria-label="Precio desde"
            className={campo}
          />
        </label>
        <label className="flex items-center gap-1.5">
          <span className={suave}>hasta</span>
          <input
            value={precio.hasta}
            onChange={e => cambiarHasta(e.target.value)}
            inputMode="decimal"
            type="text"
            placeholder="0.00"
            aria-label="Precio hasta"
            className={campo}
          />
        </label>
        {hayAlgo && (
          <button
            type="button"
            onClick={quitar}
            className={`${chipInactive} min-h-[44px] px-3 rounded-full text-xs font-medium transition whitespace-nowrap`}
          >
            Quitar precio
          </button>
        )}
      </div>

      {/* Se podó "Escribe un precio y ves solo ese. El «hasta» se llena solo."
          (25-ago-2026, aprobado por Daniel): los dos campos ya dicen "desde" y
          "hasta" con su placeholder, y el autorrelleno se ve al escribir. Lo
          que SÍ se queda es el aviso de abajo (`aviso`), que aparece solo
          cuando el precio escrito no existe — ése informa, no describe.
          Candado: poda-textos-cxc-multifashion.test.ts. */}

      {/* 🔴 ACÁ NO VA UNA FILA DE BOTONES DE PRECIO. Estuvo del 23 al 24-ago-2026
          y Daniel la retiró: *"no quiero botones de precios, solo escribirlo y
          ya"* — y sobre cuántos mostrar en Tommy, *"ninguno"*. Lo único que se
          pinta debajo de los campos es el aviso de acá abajo, y solo cuando el
          precio escrito no existe. */}
      {aviso && (
        <p role="status" className="text-xs text-amber-700">
          {aviso}
        </p>
      )}
    </div>
  );
}

interface CatalogoFiltersProps {
  marca: MarcaUiKey;
  searchInput: string;
  onSearchChange: (v: string) => void;
  gender: string;
  onGenderChange: (v: string) => void;
  category: string;
  onCategoryChange: (v: string) => void;
  bultosFilter?: boolean;
  onBultosFilterChange?: (v: boolean) => void;
  /** «Llegada reciente» (22-nov-2026, `DISTINTIVO_NUEVO`): artículos con alguna
   *  llegada ≤ 30 días; SOLO admin y sin palabra (una bolita). La página pasa
   *  `onNuevoFilterChange` SOLO si hay al
   *  menos uno: sin él, la opción no se dibuja. */
  nuevoFilter?: boolean;
  onNuevoFilterChange?: (v: boolean) => void;
  /** Los dos campos de precio, tal cual los escribió la persona. */
  precio?: FiltroPrecio;
  /** Se llama con los DOS campos a la vez: el espejo cambia los dos juntos. */
  onPrecioChange?: (precio: FiltroPrecio) => void;
  /** Precios que EXISTEN en este catálogo, ya derivados de los productos que
   *  la pantalla tiene en memoria (`preciosDelCatalogo`). Nunca una consulta. */
  preciosDisponibles?: number[];
  sortBy: string;
  onSortByChange: (v: string) => void;
  filteredCount: number;
  onClearAll: () => void;
  /** Opciones YA derivadas de los productos (ver lib/catalogo/filtros-derivados).
   *  Sin ellas se usan las de `MARCA_THEME` tal cual — que es también el
   *  fail-open: quien no las calcule ve exactamente lo de antes. */
  genderOptions?: OpcionFiltro[];
  categoryOptions?: OpcionFiltro[];
  /** Propuesta estilo Apple (`CATALOGOS_APPLE_2026_10`). Solo la pasa el
   *  catálogo interno: el público y Administrar siguen como hoy. */
  apple?: boolean;
  /** «[Buscar…] [Filtros] [↕]» en UNA fila (`CATALOGOS_APPLE_2026_10_B`):
   *  la cantidad va en gris dentro del campo y los filtros se abren abajo. */
  unaFila?: boolean;
  /** Filtro «a»: «Actualizado 2:41 pm ↻» del celular, al lado de la cantidad. */
  frescuraCelular?: ReactNode;
  /** catalogo-mas-04: «Actualizado h:mm pm ↻» de la computadora. Con él, la
   *  cantidad sale del buscador y va con la hora al final de la fila de filtros. */
  frescuraComputadora?: ReactNode;
}

/**
 * 🔴 Filtro «a» (revisión 14-nov-2026, `FILTRO_A_2026_11`): en el celular, el
 * buscador gris con el ícono de filtros; Ordenar, Género, Categoría, el precio
 * y «2+ bultos» viven en la hoja «Filtros». De `sm` para arriba, lo de hoy.
 */
export default function CatalogoFilters(props: CatalogoFiltersProps) {
  if (!FILTRO_A_2026_11) return <CatalogoFiltrosDeHoy {...props} />;
  return (
    <>
      <CatalogoFiltroACelular {...props} />
      <div className="hidden sm:block"><CatalogoFiltrosDeHoy {...props} /></div>
    </>
  );
}

const ORDEN_CATALOGO = [
  { valor: "relevancia", etiqueta: "Relevancia" },
  { valor: "precio-asc", etiqueta: "Precio: menor a mayor" },
  { valor: "precio-desc", etiqueta: "Precio: mayor a menor" },
  { valor: "nombre-az", etiqueta: "Nombre A-Z" },
];
/** Los mismos cuatro, cortos: caben de a dos por fila en la hoja «Filtrar». */
const ORDEN_CORTO = [
  { valor: "relevancia", etiqueta: "Relevancia" },
  { valor: "precio-asc", etiqueta: "Menor precio" },
  { valor: "precio-desc", etiqueta: "Mayor precio" },
  { valor: "nombre-az", etiqueta: "Nombre A-Z" },
];

function CatalogoFiltroACelular({
  marca, searchInput, onSearchChange, gender, onGenderChange, category, onCategoryChange,
  bultosFilter = false, onBultosFilterChange, precio = PRECIO_VACIO, onPrecioChange, preciosDisponibles = [],
  sortBy, onSortByChange, filteredCount, onClearAll, genderOptions, categoryOptions, frescuraCelular,
  nuevoFilter = false, onNuevoFilterChange,
}: CatalogoFiltersProps) {
  const theme = getMarcaTheme(marca)!;
  const f = theme.filtros;
  const generoOpts = (genderOptions ?? f.genderOptions).filter(o => o.value);
  const categoriaOpts = (categoryOptions ?? f.categoryOptions).filter(o => o.value);
  const conCategorias = theme.features.categoryChips && categoriaOpts.length > 0;
  const conBultos = theme.features.filtroBultos && !!onBultosFilterChange;
  const conPrecio = theme.features.filtroPrecio && !!onPrecioChange;
  const hayPrecio = conPrecio && !!(precio.desde.trim() || precio.hasta.trim());
  const textoPrecio = precio.desde.trim() === precio.hasta.trim() || !precio.hasta.trim()
    ? `$${precio.desde.trim()}` : `$${precio.desde.trim() || "0"}–$${precio.hasta.trim()}`;
  const filtros: FiltroDeLaHoja[] = [
    ...(generoOpts.length > 0 ? [{ clave: "genero", etiqueta: "Género", opciones: generoOpts.map(o => ({ valor: o.value, etiqueta: o.label })), valor: gender, onCambiar: onGenderChange }] : []),
    ...(conCategorias ? [{ clave: "categoria", etiqueta: "Categoría", todos: "Todas", opciones: categoriaOpts.map(o => ({ valor: o.value, etiqueta: o.label })), valor: category, onCambiar: onCategoryChange }] : []),
  ];
  const puestosExtra: FiltroPuesto[] = [
    ...(conBultos && bultosFilter ? [{ clave: "bultos", texto: "2+ bultos", onQuitar: () => onBultosFilterChange!(false) }] : []),
    ...(onNuevoFilterChange && nuevoFilter ? [{ clave: "nuevo", texto: "●", onQuitar: () => onNuevoFilterChange(false) }] : []),
    ...(hayPrecio ? [{ clave: "precio", texto: textoPrecio, onQuitar: () => onPrecioChange!(PRECIO_VACIO) }] : []),
  ];
  if (CATALOGO_FILTRO_2026_11) {
    // Categoría con 2+ opciones (Joybees, todo clogs, no la muestra).
    const categoria = conCategorias && categoriaOpts.length > 1 ? filtros.find(x => x.clave === "categoria") : undefined;
    const genero = filtros.find(x => x.clave === "genero");
    const grupo = (x: FiltroDeLaHoja) => ({ opciones: x.opciones, valor: x.valor, onCambiar: x.onCambiar });
    return (
      <FiltrarCelular
        busqueda={searchInput}
        onBuscar={onSearchChange}
        categoria={categoria && grupo(categoria)}
        genero={genero && grupo(genero)}
        orden={{ opciones: opcionesDeOrden(ORDEN_CORTO, true), valor: sortBy || "relevancia", onCambiar: onSortByChange }}
        precio={conPrecio ? <PrecioDesdeHasta precio={precio} onChange={onPrecioChange!} precios={preciosDisponibles} /> : undefined}
        bultos={conBultos ? { activo: bultosFilter, onCambiar: v => onBultosFilterChange!(v) } : undefined}
        nuevo={onNuevoFilterChange ? { activo: nuevoFilter, onCambiar: onNuevoFilterChange } : undefined}
        puestos={[...filtrosPuestos([...filtros].reverse()), ...puestosExtra]}
        cantidad={filteredCount}
        frescura={frescuraCelular}
      />
    );
  }
  return (
    <div data-filtro-a-catalogo className="mb-3 space-y-2 sm:hidden">
      <BuscadorConFiltros
        busqueda={searchInput}
        onBuscar={onSearchChange}
        placeholder="Buscar nombre o código"
        orden={{ opciones: opcionesDeOrden(ORDEN_CATALOGO), valor: sortBy || "relevancia", onCambiar: onSortByChange }}
        filtros={filtros}
        puestosExtra={puestosExtra}
        onRestablecer={() => { onClearAll(); onSortByChange("relevancia"); }}
        extra={(conPrecio || conBultos) ? (
          <>
            {conPrecio && (
              <SeccionHoja titulo="Precio">
                <PrecioDesdeHasta precio={precio} onChange={onPrecioChange!} precios={preciosDisponibles} />
              </SeccionHoja>
            )}
            {conBultos && (
              <SeccionHoja titulo="Disponibilidad">
                <RenglonInterruptor etiqueta="2+ bultos" activo={bultosFilter} onCambiar={v => onBultosFilterChange!(v)} />
              </SeccionHoja>
            )}
          </>
        ) : undefined}
      />
      <div data-cantidad className="flex flex-wrap items-center gap-x-1.5 text-sm text-gray-500">
        <span>{filteredCount} {filteredCount === 1 ? "producto" : "productos"}</span>
        {frescuraCelular && <><span aria-hidden="true" className="text-gray-300">·</span><span className="inline-flex [&>*]:!m-0">{frescuraCelular}</span></>}
      </div>
    </div>
  );
}

/** «Desde» y «Hasta» en UNA línea (19-nov-2026: la hoja cabe sin deslizar).
 *  El ESPEJO de siempre: mientras «Hasta» siga igual a «Desde» (o vacío),
 *  escribir «Desde» lo copia. Letra de 16 px: con menos, el iPhone acerca la
 *  pantalla al tocar el campo. */
function PrecioDesdeHasta({ precio, onChange, precios }: { precio: FiltroPrecio; onChange: (p: FiltroPrecio) => void; precios: number[] }) {
  const espejo = !precio.hasta.trim() || precio.hasta === precio.desde;
  const aviso = mensajeFiltroPrecio(precio.desde, precio.hasta, precios);
  const campo = (etiqueta: string, valor: string, cambiar: (v: string) => void) => (
    <label className="flex min-h-[44px] min-w-0 items-center justify-between gap-2 rounded-[10px] bg-white px-3">
      <span className="text-[16px] text-gray-900">{etiqueta}</span>
      <input value={valor} onChange={e => cambiar(e.target.value)} inputMode="decimal" placeholder="$0.00" aria-label={`Precio ${etiqueta.toLowerCase()}`}
        className="w-full min-w-0 bg-transparent text-right text-[16px] tabular-nums text-gray-900 outline-none placeholder:text-gray-400" />
    </label>
  );
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {campo("Desde", precio.desde, v => onChange({ desde: v, hasta: espejo ? v : precio.hasta }))}
        {campo("Hasta", precio.hasta, v => onChange({ desde: precio.desde, hasta: v }))}
      </div>
      {aviso && <p className="px-1 pt-1.5 text-[14px] text-gray-500">{aviso}</p>}
    </div>
  );
}

function CatalogoFiltrosDeHoy({
  marca,
  searchInput, onSearchChange,
  gender, onGenderChange,
  category, onCategoryChange,
  bultosFilter = false, onBultosFilterChange,
  nuevoFilter = false, onNuevoFilterChange,
  precio = PRECIO_VACIO, onPrecioChange, preciosDisponibles = [],
  sortBy, onSortByChange,
  filteredCount, onClearAll,
  genderOptions, categoryOptions,
  apple = false,
  unaFila = false,
  frescuraComputadora,
}: CatalogoFiltersProps) {
  const theme = getMarcaTheme(marca)!;
  const f = theme.filtros;
  // Las píldoras se DERIVAN de los productos: una opción sin ni un producto
  // detrás no se dibuja, y vuelve sola el día que entre el primero (Daniel,
  // 12-ago-2026 — "veo filtro de boots, pero no veo ninguna con boots").
  const generoOpts = genderOptions ?? f.genderOptions;
  const categoriaOpts = categoryOptions ?? f.categoryOptions;
  const conGenero = grupoTieneOpciones(generoOpts);
  const conCategorias = theme.features.categoryChips && grupoTieneOpciones(categoriaOpts);
  const conBultos = theme.features.filtroBultos && !!onBultosFilterChange;
  const conPrecio = theme.features.filtroPrecio && !!onPrecioChange;

  // ── 🔴 EN EL CELULAR LOS FILTROS SE RECOGEN EN UNA FILA (24-sep-2026) ──
  // Medido a 390 px: del píxel 185 al 409 hay **224 px** de filtros —Género,
  // Categoría, PRECIO desde/hasta y Ordenar— antes de la primera foto, que
  // arrancaba en el **461**. Recogidos en «Filtros ›» (más la fila de orden)
  // son **76 px** y la primera foto sube al **313**: el primer «Agregar» entra
  // en la pantalla de 844 sin deslizar.
  //
  // ⚠️ No se va ningún filtro: Género, Categoría, el precio y el chip de bultos
  // viven DENTRO de «Filtros ›», que dice cuántos hay puestos. El buscador se
  // queda arriba y «Ordenar» al lado, como en el mockup. De `sm` para arriba la
  // pantalla es EXACTAMENTE la de hoy.
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const enCelular = CATALOGO_ORDEN_CELULAR;
  const filtrosPuestos = cuantosFiltrosPuestos({
    genero: gender,
    categoria: category,
    precioMin: conPrecio ? precio.desde.trim() : "",
    precioMax: conPrecio ? precio.hasta.trim() : "",
    soloVariosBultos: conBultos && bultosFilter,
  });

  const hasActiveFilters = !!(
    searchInput || gender || category ||
    (conBultos && bultosFilter) ||
    (!!onNuevoFilterChange && nuevoFilter) ||
    (conPrecio && (precio.desde.trim() || precio.hasta.trim()))
  );

  // Las piezas se arman UNA vez y se acomodan según el interruptor: así no
  // se duplica ningún control (candado `catalogo-orden-celular`).
  const puestosVisibles = filtrosPuestos + (onNuevoFilterChange && nuevoFilter ? 1 : 0);
  // v4: chips compactos (13 px, 36 de alto, 44 de toque). Sin la v4, el literal de hoy.
  const chipTam = unaFila ? CHIP_V4 : "px-3 py-1.5 rounded-full text-xs font-medium transition whitespace-nowrap min-h-[44px]";
  const buscador = (placeholder: string, rellenoDerecho?: string, adentro?: ReactNode) => (
    <>
      {/* Search bar */}
    <svg className={f.searchIcon} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
    <input
      value={searchInput}
      onChange={e => onSearchChange(e.target.value)}
      placeholder={placeholder}
      className={f.searchInput}
      style={rellenoDerecho ? { paddingRight: rellenoDerecho } : undefined}
    />
    {adentro}
    {searchInput && (
      <button
        onClick={() => onSearchChange("")}
        className={f.searchClear}
        aria-label="Limpiar búsqueda"
      >
        &times;
      </button>
    )}
    </>
  );
  const buscadorPiezas = buscador(f.searchPlaceholder);
  const desplegablesPiezas = (
    <>
    {onNuevoFilterChange && unaFila && (
      <ChipFiltro onClick={() => onNuevoFilterChange(!nuevoFilter)} aria-pressed={nuevoFilter} title="Llegada reciente" aria-label="Llegada reciente"
        activo={nuevoFilter} chipActive={f.chipActive} chipInactive={f.chipInactive}>
        <span aria-hidden="true" className="block h-2.5 w-2.5 rounded-full bg-[#B45309]" />
      </ChipFiltro>
    )}
    {onNuevoFilterChange && !unaFila && (
      <button onClick={() => onNuevoFilterChange(!nuevoFilter)} aria-pressed={nuevoFilter} title="Llegada reciente" aria-label="Llegada reciente"
        className={`${chipTam} ${nuevoFilter ? f.chipActive : f.chipInactive}`}>
        <span aria-hidden="true" className="block h-2.5 w-2.5 rounded-full bg-[#B45309]" />
      </button>
    )}
    {conBultos && unaFila && (
      <ChipFiltro onClick={() => onBultosFilterChange!(!bultosFilter)} aria-pressed={bultosFilter}
        activo={bultosFilter} chipActive={f.chipActive} chipInactive={f.chipInactive}>
        2+ bultos
      </ChipFiltro>
    )}
    {conBultos && !unaFila && (
      <button
        onClick={() => onBultosFilterChange!(!bultosFilter)}
        aria-pressed={bultosFilter}
        className={`${chipTam} ${
          bultosFilter ? f.chipActive : f.chipInactive
        }`}
      >
        {BULTOS_CHIP_LABEL}
      </button>
    )}

    {conGenero && (
      <FiltroDesplegable
        etiqueta="Género"
        valor={gender}
        opciones={generoOpts}
        onChange={onGenderChange}
        chipActive={f.chipActive}
        chipInactive={f.chipInactive}
        compacto={apple || unaFila}
        chip={unaFila}
      />
    )}

    {conCategorias && (
      <FiltroDesplegable
        etiqueta="Categoría"
        valor={category}
        opciones={categoriaOpts}
        onChange={onCategoryChange}
        chipActive={f.chipActive}
        chipInactive={f.chipInactive}
        compacto={apple || unaFila}
        chip={unaFila}
      />
    )}

    </>
  );
  const pildorasPiezas = (
    <>
    {conBultos && (
      <>
        {/* Chip "2 bultos o más" (feature filtroBultos) — PRIMERO de la fila
            (Daniel, 26-jul-2026): al final quedaba detrás del Género y de
            las 7 categorías, y en móvil había que arrastrar la fila para
            encontrarlo. "Un filtro que no se ve no existe" — y este corta
            123 de 490 productos en Tommy, no es decorativo.
            Dice la REGLA y no un juicio de valor sobre el inventario: la
            card no muestra Disponibilidad ni Existencia, así que el cliente
            no tendría cómo saber por qué desaparecieron productos. "Bulto"
            ya es vocabulario de la card. Umbral: 2 bultos COMPLETOS
            (Tommy = 24 pzas). */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => onBultosFilterChange!(!bultosFilter)}
            aria-pressed={bultosFilter}
            className={`${chipTam} ${
              bultosFilter ? f.chipActive : f.chipInactive
            }`}
          >
            {unaFila ? "2+ bultos" : BULTOS_CHIP_LABEL}
          </button>
        </div>

        <div className={f.divider} />
      </>
    )}

    {/* Gender chips */}
    {conGenero && (
    <div className="flex items-center gap-1.5 shrink-0">
      <span className={f.chipLabel}>Género</span>
      {generoOpts.map(opt => (
        <button
          key={opt.value}
          onClick={() => onGenderChange(gender === opt.value ? "" : opt.value)}
          className={`${chipTam} ${
            gender === opt.value ? f.chipActive : f.chipInactive
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
    )}

    {conCategorias && (
      <>
        <div className={f.divider} />

        {/* Category chips */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={f.chipLabel}>Categoría</span>
          {categoriaOpts.map(opt => (
            <button
              key={opt.value}
              onClick={() => onCategoryChange(category === opt.value ? "" : opt.value)}
              className={`${chipTam} ${
                category === opt.value ? f.chipActive : f.chipInactive
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </>
    )}

    </>
  );
  const precioPieza = conPrecio ? (
    <FiltroPrecioExacto
      precio={precio}
      onChange={onPrecioChange!}
      precios={preciosDisponibles}
      chipLabel={f.chipLabel}
      chipInactive={f.chipInactive}
    />
  ) : null;
  const botonFiltros = (
    <>
    {enCelular && (conGenero || conCategorias || conBultos || conPrecio) && (
      <button
        type="button"
        onClick={() => setFiltrosAbiertos((v) => !v)}
        aria-expanded={filtrosAbiertos}
        className={`sm:hidden inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full text-xs font-medium transition whitespace-nowrap ${
          puestosVisibles > 0 || filtrosAbiertos ? f.chipActive : f.chipInactive
        }`}
      >
        {textoBotonFiltros(puestosVisibles)}
        <span aria-hidden="true">{filtrosAbiertos ? "⌄" : "›"}</span>
      </button>
    )}
    </>
  );
  const botonLimpiar = (
    <>
    {hasActiveFilters && (
      <button onClick={onClearAll} className={f.clearAll}>
        Limpiar filtros
      </button>
    )}
    </>
  );
  const selectOrden = (
    <select
      value={sortBy}
      onChange={e => onSortByChange(e.target.value)}
      className={f.sortSelect}
    >
      <option value="relevancia">Ordenar: Relevancia</option>
      <option value="precio-asc">Precio: menor a mayor</option>
      <option value="precio-desc">Precio: mayor a menor</option>
      <option value="nombre-az">Nombre A-Z</option>
      {CATALOGO_ORDEN_GENERO_2026_12 && <option value="genero-nombre">Género y nombre</option>}
    </select>
  );
  const cantidad = (
    <span className={f.count}>
      {filteredCount} {filteredCount === 1 ? "producto" : "productos"}
    </span>
  );

  // ── v4 (`CATALOGOS_APPLE_2026_10_B` · buscadorEnUnaFila, 2-oct-2026) ──
  // Daniel rechazó la v3: «escondes mucho, mejor hacer plegables los filtros»
  // y «pon precio al nivel de categoría y género». El buscador va en su línea,
  // con la cantidad en gris adentro; debajo, UNA fila de chips a la vista que
  // se DESLIZA de lado si no cabe (nunca la página): «2+ bultos» · Género ·
  // Categoría · Precio · orden. Igual en el celular y
  // en la computadora: cada grupo es un chip con su menú. Nada se duplica.
  if (unaFila) {
    const ordenado = sortBy !== "relevancia";
    return (
      <div className="mb-3 space-y-1">
        {/* Línea 1: el buscador, con la cantidad adentro. Línea 2: los filtros
            y el orden, en UNA fila (celular y computadora). */}
        <div className="relative">
          {frescuraComputadora ? buscador("Buscar nombre o código", searchInput ? "2.75rem" : "1rem") : buscador("Buscar nombre o código", searchInput ? "9.5rem" : "7rem",
              <span data-cantidad className={`pointer-events-none absolute top-1/2 -translate-y-1/2 whitespace-nowrap text-xs text-gray-400 ${searchInput ? "right-11" : "right-3.5"}`}>
                {filteredCount} {filteredCount === 1 ? "producto" : "productos"}
              </span>)}
        </div>
        <div data-fila-filtros className={`${FILA_QUE_SE_DESLIZA} items-center py-1 lg:flex-wrap lg:overflow-x-visible`}>
          {/* Celular y computadora IGUAL (2-oct-2026, Daniel: «¿los chips y un
              dropdown con opciones sería más Apple?»): un chip con menú por
              grupo, no las filas de píldoras «Todos · Women · Men…». */}
          {desplegablesPiezas}
          {conPrecio && (
            <FiltroPrecioChip precio={precio} onChange={onPrecioChange!} precios={preciosDisponibles}
              chipActive={f.chipActive} chipInactive={f.chipInactive} chip />
          )}
          <div title={textoOrdenCorto(sortBy)} className={`${CHIP_V4} gap-1 ${ordenado ? f.chipActive : f.chipInactive}`}>
            <span aria-hidden="true" className="pointer-events-none inline-flex items-center">{ORDEN_ICONO_DE_LINEA ? <ArrowUpDown className="h-3.5 w-3.5" strokeWidth={1.75} /> : "↕"}<span className="ml-1">{textoOrdenCorto(sortBy)}</span></span>
            <span className="absolute inset-0 opacity-0 [&>select]:h-full [&>select]:w-full">{selectOrden}</span>
          </div>
          {hasActiveFilters && <span className="shrink-0 whitespace-nowrap">{botonLimpiar}</span>}
          {frescuraComputadora && (
            <span data-cantidad className="ml-auto inline-flex shrink-0 items-center gap-x-1.5 whitespace-nowrap text-sm text-gray-500">
              <span>{filteredCount} {filteredCount === 1 ? "producto" : "productos"}</span>
              <span aria-hidden="true" className="text-gray-300">·</span>
              <span className="inline-flex [&>*]:!m-0">{frescuraComputadora}</span>
            </span>
          )}
        </div>
      </div>
    );
  }

  // ── PROPUESTA ESTILO APPLE (`CATALOGOS_APPLE_2026_10`, solo catálogo interno) ──
  // Celular: buscador · [Filtros  … N productos] y adentro de «Filtros» van
  // Género, Categoría, el precio y Ordenar. Computadora: Precio, Ordenar y la
  // cantidad en UNA fila. Mismos controles, mismo lugar del buscador.
  if (apple) {
    const c = clasesBarraFiltros(filtrosAbiertos);
    return (
      <div className={c.contenedor}>
        <div className={c.buscador}>{buscadorPiezas}</div>
        <span className={c.botonFiltros}>{botonFiltros}</span>
        <span className={c.limpiar}>{botonLimpiar}</span>
        <div className={c.orden}>
          <span aria-hidden="true" className={`${c.ordenChip} items-center gap-1 min-h-[44px] px-3 rounded-full text-xs font-medium whitespace-nowrap ${sortBy !== "relevancia" ? f.chipActive : f.chipInactive}`}>
            {ORDEN_ICONO_DE_LINEA ? <ArrowUpDown className="h-3.5 w-3.5" strokeWidth={1.75} /> : "↕"} {textoOrdenCorto(sortBy)}
          </span>
          <span className={c.ordenSelect}>{selectOrden}</span>
        </div>
        <span className={c.cantidad}>{cantidad}</span>
        <div className={c.desplegables}>{desplegablesPiezas}</div>
        <div className={c.pildoras}>{pildorasPiezas}</div>
        {precioPieza && <div className={c.precio}>{precioPieza}</div>}
      </div>
    );
  }

  return (
    <div className={enCelular ? "flex flex-col space-y-3 mb-6 sm:block" : "space-y-3 mb-6"}>
      {/* Search bar */}
      <div className={enCelular ? "relative order-1" : "relative"}>
        {buscadorPiezas}
      </div>

      {/* ── CELULAR Y iPAD (hasta lg): un desplegable por grupo, fila que ENVUELVE ──
          Es la misma información que la fila de píldoras de al lado, pero sin
          arrastre horizontal: `flex-wrap` la baja de renglón en vez de esconder
          lo que no entra. Medido: 813 px de arrastre a 390 → 0, y 559 px a
          834 (iPad vertical) → 0. */}
      <div className={enCelular
        ? `${filtrosAbiertos ? "flex" : "hidden"} sm:flex lg:hidden flex-wrap items-center gap-2 order-3`
        : "flex lg:hidden flex-wrap items-center gap-2"}>
        {desplegablesPiezas}
      </div>

      {/* ── iPAD HORIZONTAL Y ESCRITORIO (lg+): la fila de píldoras, que ENVUELVE ──
          `flex-wrap` sin tope: lo que no entra baja de renglón en vez de
          esconderse a la derecha. **A 1440 no cambia NADA** — ahí las píldoras
          ya entraban en una línea (0 px de arrastre, medido en las 3 marcas y
          las 2 vistas), y `flex-wrap` no mueve nada que ya quepa.
          El corte NO se movió a `xl` a propósito: ver el porqué arriba.
          `overflow-x-auto` se queda como última red por si un grupo suelto
          fuera más ancho que la pantalla entera. */}
      <div className="hidden lg:flex flex-wrap items-center gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-4 px-4">
        {pildorasPiezas}
      </div>

      {/* ── PRECIO: dos campos, pero se escribe uno solo (ver cabecera) ──
          Va en su propia franja y no metido en la fila de orden: son DOS campos
          más una lista de precios reales, y apretados contra el select de orden
          la fila no entraba en un iPhone. */}
      {conPrecio && (
        <div className={enCelular
          ? `${filtrosAbiertos ? "" : "hidden"} sm:block order-4`
          : undefined}>
          {precioPieza}
        </div>
      )}

      {/* Sort + count + clear.
          `flex-wrap` en las dos filas: se queda aunque el select de precio se
          haya ido a su propia franja (23-ago-2026). Nació porque con DOS selects
          la fila medía 404px contra 358 de ancho útil a 390px y la PÁGINA entera
          se iba en scroll horizontal; sacarlo ahora sería confiar en que
          "Limpiar filtros" + orden + conteo siempre entren, y no cuesta nada. */}
      {/* El `order-2` va en un envoltorio para no tocar la clase de la fila:
          el `flex-wrap` de aquí abajo es un candado medido (404 px contra 358)
          y se queda LITERAL. */}
      <div className={enCelular ? "order-2" : undefined}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {/* «Filtros ›» — SOLO hasta `sm`. Abre y cierra los mismos controles
              de siempre, que siguen viviendo donde vivían: no se duplicó ni un
              desplegable. El número dice cuántos hay puestos. */}
          {botonFiltros}
          {botonLimpiar}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 ml-auto">
          {selectOrden}
          {/* El número suelto ("490") no le decía NADA al cliente: quedaba
              pegado al select de orden como si fuera parte de él. Con la
              palabra al lado se lee solo. */}
          {cantidad}
        </div>
      </div>
      </div>
    </div>
  );
}
