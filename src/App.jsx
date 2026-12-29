import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Compass,
  Copy,
  Download,
  Expand,
  Flag,
  Folder,
  FolderOpen,
  Grid2X2,
  Hash,
  Heart,
  Image,
  Info,
  Lightbulb,
  PawPrint,
  Pizza,
  Plane,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Shuffle,
  Smile,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Upload,
  Users,
  WandSparkles,
  X,
} from "lucide-react";
import {
  DEFAULT_SELECTION,
  MAX_EMOJIS,
  PLATFORMS,
  SUGGESTIONS,
  artUrl,
  findEmoji,
  getSprite,
  isOfficial,
  pairKey,
  searchEmojis,
} from "./lib/emoji.js";
import {
  canvasBlob,
  downloadBlob,
  renderSticker,
  stickerFilename,
} from "./lib/render.js";
import {
  readFavorites,
  restoreFolder,
  storeFolder,
  writeFavorites,
} from "./lib/storage.js";

const CATEGORIES = [
  { id: "all", label: "Todos", icon: Grid2X2 },
  { id: "faces", label: "Caras", icon: Smile },
  { id: "animals", label: "Animales", icon: PawPrint },
  { id: "food", label: "Comida", icon: Pizza },
  { id: "travel", label: "Viajes", icon: Plane },
  { id: "activities", label: "Actividades", icon: Trophy },
  { id: "objects", label: "Objetos", icon: Lightbulb },
  { id: "symbols", label: "Símbolos", icon: Hash },
  { id: "people", label: "Personas", icon: Users },
  { id: "flags", label: "Banderas", icon: Flag },
];

function BrandMark({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="brand-gradient" x2="1" y2="1">
          <stop stopColor="#b18aff" />
          <stop offset="1" stopColor="#7545ef" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#brand-gradient)" />
      <path
        d="M32 11c3 10 5 12 15 15-10 3-12 5-15 15-3-10-5-12-15-15 10-3 12-5 15-15Z"
        fill="white"
      />
      <path
        d="M48 37c1.4 5 2.6 6.2 7 7-4.4 1-5.6 2.3-7 7-1.4-4.7-2.6-6-7-7 4.4-.8 5.6-2 7-7ZM16 42c1 3.5 1.8 4.3 5 5-3.2.7-4 1.5-5 5-1-3.5-1.8-4.3-5-5 3.2-.7 4-1.5 5-5Z"
        fill="#eee5ff"
      />
    </svg>
  );
}

function AndroidIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="m7 4-2-2m12 2 2-2M4 11h16M7 11V9a5 5 0 0 1 10 0v2M5 11v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6M8 19v3m8-3v3M2 12v5m20-5v5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9" cy="8" r=".8" fill="currentColor" />
      <circle cx="15" cy="8" r=".8" fill="currentColor" />
    </svg>
  );
}

function AppleIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M16.8 12.8c0-2 1.6-3 1.7-3.1-.9-1.4-2.3-1.6-2.8-1.6-1.2-.1-2.4.7-3 .7-.6 0-1.6-.7-2.6-.7-1.4 0-2.7.8-3.4 2-1.4 2.4-.4 6 1 8 .7 1 1.4 2 2.5 1.9 1 0 1.4-.6 2.6-.6s1.6.6 2.7.6 1.8-1 2.4-1.9c.8-1.1 1.1-2.2 1.1-2.3-.1 0-2.2-.8-2.2-3ZM14.8 6.7c.6-.8 1.1-1.8 1-2.9-.9 0-2 .6-2.7 1.3-.6.7-1.1 1.8-1 2.8 1 .1 2-.5 2.7-1.2Z" />
    </svg>
  );
}

function PlatformIcon({ platform, size = 20 }) {
  if (platform === "whatsapp")
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M20.4 11.7a8.4 8.4 0 0 1-12.5 7.4L3 20.5l1.4-4.8a8.4 8.4 0 1 1 16-4Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M8.2 7.4c-.3.1-.8.8-.8 1.5 0 2.8 3.6 6.4 6.5 6.4.7 0 1.4-.6 1.5-.9l.2-.8-2.1-1.1-.8.8c-1.3-.5-2.6-1.8-3.1-3.1l.8-.8-1.1-2.1-.8.1Z"
          fill="currentColor"
        />
      </svg>
    );
  if (platform === "imessage")
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M20.5 11.3c0 4.2-3.8 7.3-8.5 7.3-1 0-2-.2-3-.5L4 20l1.2-4.1A6.8 6.8 0 0 1 3.5 11c0-4.1 3.8-7.3 8.5-7.3s8.5 3.2 8.5 7.6Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="8" cy="11" r="1" fill="currentColor" />
        <circle cx="12" cy="11" r="1" fill="currentColor" />
        <circle cx="16" cy="11" r="1" fill="currentColor" />
      </svg>
    );
  if (platform === "signal")
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M20 12a8 8 0 0 1-8 8c-1.1 0-2.2-.2-3.2-.6L5 21l1.3-3.7A8 8 0 1 1 20 12Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 8.5h7v7h-7z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M9 4.5h6M4.5 9v6M19.5 9v6M9 19.5h6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="m21 3-5.5 18-4.8-7.2L3 9 21 3Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="m10.7 13.8 5-5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function EmojiIcon({ emoji, style = "android", size = 36, className = "" }) {
  if (!emoji) return null;
  const sprite =
    getSprite(emoji, style, false) || getSprite(emoji, style, true);
  if (!sprite)
    return (
      <span
        className={`emoji-icon native-emoji ${className}`}
        style={{ width: size, height: size, fontSize: size * 0.85 }}
        aria-hidden="true"
      >
        {emoji.emoji}
      </span>
    );
  const [sheet, x, y] = sprite;
  const hires = !getSprite(emoji, style, false);
  const tile = hires ? 160 : 64;
  const scale = size / tile;
  const columns = hires ? 12 : 32;
  return (
    <span
      className={`emoji-icon ${className}`}
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        backgroundImage: `url('/sprites/${style === "ios" ? "apple" : "google"}/${hires ? "hires" : "grid"}-${sheet}.webp')`,
        backgroundSize: `${columns * tile * scale}px ${columns * tile * scale}px`,
        backgroundPosition: `${-x * tile * scale}px ${-y * tile * scale}px`,
      }}
    />
  );
}

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      className={`toggle ${checked ? "on" : ""}`}
      onClick={() => onChange(!checked)}
      role="switch"
      aria-checked={checked}
      aria-label={label}
    >
      <span />
    </button>
  );
}

function Modal({ title, subtitle, children, onClose, wide = false }) {
  useEffect(() => {
    const handler = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = old;
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className={`modal ${wide ? "wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-heading">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-button" aria-label="Cerrar" onClick={onClose}>
            <X size={21} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function SuggestionCard({ recipe, catalog, style, onClick, large = false }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let alive = true;
    const file =
      style === "android"
        ? artUrl(catalog, recipe.ids[0], recipe.ids[1])
        : null;
    if (file) {
      setUrl(file);
      return;
    }
    if (!catalog) return;
    renderSticker({ ids: recipe.ids, style, catalog, size: 160 }).then(
      ({ canvas }) => {
        if (alive) setUrl(canvas.toDataURL());
      },
    );
    return () => {
      alive = false;
    };
  }, [recipe.ids, catalog, style]);
  return (
    <button
      className={`suggestion-card ${large ? "large" : ""}`}
      onClick={() => onClick(recipe.ids)}
      title={recipe.title}
    >
      <span
        className="suggestion-art"
        style={{ backgroundColor: recipe.color || "#292535" }}
      >
        {url ? (
          <img src={url} alt={recipe.title} loading="lazy" />
        ) : (
          <Sparkles size={28} />
        )}
      </span>
      <span>{recipe.title}</span>
    </button>
  );
}

export default function App() {
  const [catalog, setCatalog] = useState(null);
  const [selected, setSelected] = useState(DEFAULT_SELECTION);
  const [style, setStyle] = useState("android");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [activeSlot, setActiveSlot] = useState(null);
  const [platform, setPlatform] = useState("whatsapp");
  const [format, setFormat] = useState("webp");
  const [size, setSize] = useState(512);
  const [transparent, setTransparent] = useState(true);
  const [outline, setOutline] = useState(false);
  const [quality, setQuality] = useState(95);
  const [background, setBackground] = useState("checker");
  const [preview, setPreview] = useState(null);
  const [kind, setKind] = useState("original");
  const [rendering, setRendering] = useState(false);
  const [toast, setToast] = useState(null);
  const [modal, setModal] = useState(null);
  const [favorites, setFavorites] = useState(readFavorites);
  const [folder, setFolder] = useState(null);
  const [imported, setImported] = useState({});
  const [importCount, setImportCount] = useState(0);
  const [mobileLibrary, setMobileLibrary] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const searchRef = useRef(null);
  const importRef = useRef(null);
  const toastTimer = useRef(null);

  const notify = useCallback((message, type = "success") => {
    setToast({ message, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(() => {
    fetch("/data/catalog.json")
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(setCatalog)
      .catch(() =>
        notify(
          "No se pudo cargar el catálogo local. Ejecuta npm run assets.",
          "error",
        ),
      );
    restoreFolder().then((handle) => {
      if (handle) setFolder(handle);
    });
    const shortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("keydown", shortcut);
      clearTimeout(toastTimer.current);
    };
  }, [notify]);

  useEffect(() => {
    if (!catalog) return;
    let alive = true;
    setRendering(true);
    renderSticker({
      ids: selected,
      style,
      catalog,
      imported,
      size: 512,
      transparent,
      outline,
    })
      .then((result) => {
        if (!alive) return;
        setPreview(result.canvas.toDataURL("image/png"));
        setKind(result.kind);
        setRendering(false);
      })
      .catch(() => {
        if (alive) {
          setRendering(false);
          notify("No se pudo crear la vista previa.", "error");
        }
      });
    return () => {
      alive = false;
    };
  }, [selected, style, catalog, imported, transparent, outline, notify]);

  useEffect(() => {
    writeFavorites(favorites);
  }, [favorites]);

  const emojis = useMemo(
    () => searchEmojis(catalog, query, category),
    [catalog, query, category],
  );
  const selection = selected.map((id) => findEmoji(catalog, id));
  const favoriteKey = `${style}:${selected.join("|")}`;
  const isFavorite = favorites.some((item) => item.key === favoriteKey);
  const official =
    selected.length === 2 && isOfficial(catalog, selected[0], selected[1]);
  const currentPlatform = PLATFORMS[platform];
  const compatible =
    platform === "whatsapp"
      ? format === "webp" && size === 512
      : platform === "imessage"
        ? format === "png" && [300, 408, 618].includes(size)
        : ["png", "webp"].includes(format) && size === 512;

  function chooseEmoji(emoji) {
    if (activeSlot !== null && activeSlot < selected.length) {
      setSelected((previous) =>
        previous.map((id, index) => (index === activeSlot ? emoji.id : id)),
      );
      setActiveSlot(null);
    } else if (selected.length >= MAX_EMOJIS) {
      notify(`Puedes combinar hasta ${MAX_EMOJIS} emojis a la vez.`, "info");
    } else {
      setSelected((previous) => [...previous, emoji.id]);
      setActiveSlot(null);
    }
  }

  function removeEmoji(index) {
    setSelected((previous) => previous.filter((_, i) => i !== index));
    setActiveSlot(null);
  }

  function randomize() {
    if (!catalog) return;
    const choices = catalog.art.filter((name) => name.split("_").length === 2);
    if (!choices.length) {
      notify("No hay originales locales todavía.", "info");
      return;
    }
    const file = choices[Math.floor(Math.random() * choices.length)];
    const [a, b] = file.replace(/\.(png|webp)$/, "").split("_");
    if (findEmoji(catalog, a) && findEmoji(catalog, b)) {
      setSelected([a, b]);
      setActiveSlot(null);
    }
  }

  function loadRecipe(ids) {
    setSelected(ids);
    setActiveSlot(null);
    setModal(null);
  }

  function toggleFavorite() {
    if (selected.length < 2) {
      notify("Añade al menos dos emojis para guardar tu mezcla.", "info");
      return;
    }
    if (isFavorite) {
      setFavorites((previous) =>
        previous.filter((item) => item.key !== favoriteKey),
      );
      notify("Eliminado de Mis creaciones.");
    } else {
      setFavorites((previous) => [
        { key: favoriteKey, ids: selected, style, date: Date.now() },
        ...previous,
      ]);
      notify("Guardado en Mis creaciones.");
    }
  }

  function changePlatform(value) {
    setPlatform(value);
    setFormat(PLATFORMS[value].format);
    setSize(PLATFORMS[value].size);
  }

  async function makeBlob(targetFormat = format, limit = currentPlatform.limit) {
    const result = await renderSticker({
      ids: selected,
      style,
      catalog,
      imported,
      size,
      transparent,
      outline,
    });
    return canvasBlob(result.canvas, targetFormat, quality / 100, limit);
  }

  async function exportSticker(destination = null) {
    if (selected.length < 2) return;
    if (!compatible) {
      notify(`Para ${currentPlatform.name}: ${currentPlatform.note}`, "info");
      return;
    }
    try {
      const blob = await makeBlob();
      const filename = stickerFilename(selected, catalog, format);
      if (destination) {
        try {
          const permission = await destination.queryPermission?.({
            mode: "readwrite",
          });
          if (permission && permission !== "granted") {
            const granted = await destination.requestPermission({
              mode: "readwrite",
            });
            if (granted !== "granted") throw new Error("permission");
          }
          const handle = await destination.getFileHandle(filename, {
            create: true,
          });
          const writable = await handle.createWritable();
          await writable.write(blob);
          await writable.close();
          notify(`Guardado en ${destination.name} · ${format.toUpperCase()}`);
          return;
        } catch {
          notify(
            "No se pudo escribir en la carpeta. Se descargará el archivo.",
            "info",
          );
        }
      }
      downloadBlob(blob, filename);
      notify(
        `Sticker descargado · ${format.toUpperCase()} · ${size} × ${size}`,
      );
    } catch (error) {
      notify(error.message || "No se pudo exportar el sticker.", "error");
    }
  }

  async function chooseFolder() {
    if (!window.showDirectoryPicker) {
      notify(
        "Tu navegador no permite elegir carpetas. Usa Chrome o Edge en local; se guardará en Descargas.",
        "info",
      );
      return null;
    }
    try {
      const handle = await window.showDirectoryPicker({
        id: "emoji-kitchen",
        mode: "readwrite",
      });
      setFolder(handle);
      await storeFolder(handle);
      notify(`Carpeta seleccionada: ${handle.name}`);
      return handle;
    } catch (error) {
      if (error.name !== "AbortError")
        notify("No se pudo abrir el selector de carpetas.", "error");
      return null;
    }
  }

  async function saveToFolder() {
    if (selected.length < 2) return;
    if (!folder) {
      if (!window.showDirectoryPicker) {
        await exportSticker();
        notify(
          "Se descargará en Descargas. Chrome o Edge permiten elegir otra carpeta.",
          "info",
        );
        return;
      }
      const handle = await chooseFolder();
      if (!handle) return;
      await exportSticker(handle);
      return;
    }
    await exportSticker(folder);
  }

  async function copySticker() {
    if (selected.length < 2) return;
    try {
      if (!navigator.clipboard?.write || !window.ClipboardItem)
        throw new Error("clipboard");
      const blob = await makeBlob("png", Infinity);
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);
      notify("Sticker copiado. Pégalo donde quieras.");
    } catch {
      notify(
        "Tu navegador no permite copiar imágenes aquí. Usa Descargar sticker.",
        "info",
      );
    }
  }

  async function importArtwork(event) {
    const files = [...(event.target.files || [])];
    const next = {};
    for (const file of files) {
      if (!/\.(png|webp)$/i.test(file.name)) continue;
      const relative = file.webkitRelativePath || file.name;
      const match = relative.match(
        /(?:^|\/)(u?[0-9a-f]+(?:-u?[0-9a-f]+)*)_(u?[0-9a-f]+(?:-u?[0-9a-f]+)*)\.(?:png|webp)$/i,
      );
      const mirror = relative.match(
        /(?:^|\/)([0-9a-f-]+)\/([0-9a-f-]+)\.(?:png|webp)$/i,
      );
      const clean = (code) =>
        code
          .toLowerCase()
          .split("-")
          .map((part) => part.replace(/^u/, ""))
          .join("-");
      if (match)
        next[
          pairKey(
            findEmoji(catalog, clean(match[1]))?.id || clean(match[1]),
            findEmoji(catalog, clean(match[2]))?.id || clean(match[2]),
          )
        ] = URL.createObjectURL(file);
      else if (mirror)
        next[
          pairKey(
            findEmoji(catalog, clean(mirror[1]))?.id || clean(mirror[1]),
            findEmoji(catalog, clean(mirror[2]))?.id || clean(mirror[2]),
          )
        ] = URL.createObjectURL(file);
    }
    const count = Object.keys(next).length;
    if (count) {
      setImported((previous) => ({ ...previous, ...next }));
      setImportCount((previous) => previous + count);
      notify(
        `${count.toLocaleString("es-ES")} originales importados desde tu ordenador.`,
      );
    } else
      notify(
        "No se encontraron archivos con nombres de Emoji Kitchen.",
        "info",
      );
    event.target.value = "";
  }

  const closeModal = useCallback(() => setModal(null), []);

  return (
    <div className="app-shell">
      <header className="topbar">
        <a
          className="brand"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            setModal(null);
          }}
          aria-label="Emoji Kitchen Studio"
        >
          <BrandMark />
          <span>
            emoji<span className="brand-light">kitchen</span>
          </span>
          <span className="studio-pill">STUDIO</span>
        </a>
        <nav className="top-nav" aria-label="Navegación principal">
          <button
            className={!modal ? "active" : ""}
            onClick={() => setModal(null)}
          >
            <WandSparkles size={17} />
            Crear
          </button>
          <button
            className={modal === "favorites" ? "active" : ""}
            onClick={() => setModal("favorites")}
          >
            <Heart size={17} />
            Mis creaciones
            {favorites.length > 0 && (
              <span className="nav-count">{favorites.length}</span>
            )}
          </button>
          <button
            className={modal === "explore" ? "active" : ""}
            onClick={() => setModal("explore")}
          >
            <Compass size={17} />
            Explorar
          </button>
        </nav>
        <div className="top-actions">
          <span className="local-badge">
            <i />
            100% local
          </span>
          <button
            className="icon-button settings-button"
            aria-label="Ajustes"
            onClick={() => setModal("settings")}
          >
            <Settings2 size={20} />
          </button>
        </div>
      </header>

      <main className="main-content">
        <section className="page-heading">
          <div>
            <div className="eyebrow">
              <span />
              UN POCO DE MAGIA. MUCHO DE TI.
            </div>
            <h1>
              Mezcla. Crea. <span>Sorprende.</span>
            </h1>
            <p>
              Tu estudio de emojis, sin límites y sin salir de tu ordenador.
            </p>
          </div>
          <button className="help-button" onClick={() => setModal("help")}>
            <CircleHelp size={17} />
            Guía rápida
            <ArrowUpRight size={15} />
          </button>
        </section>

        <div className="workspace-grid">
          <aside
            className={`panel library-panel ${mobileLibrary ? "mobile-open" : ""}`}
          >
            <div className="panel-heading">
              <div className="heading-title">
                <Grid2X2 size={18} />
                <h2>Biblioteca de emojis</h2>
              </div>
              <span className="count-badge">
                {catalog ? catalog.emojis.length.toLocaleString("es-ES") : "…"}
              </span>
              <button
                className="icon-button mobile-close"
                aria-label="Cerrar biblioteca"
                onClick={() => setMobileLibrary(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="library-search">
              <Search size={17} />
              <input
                ref={searchRef}
                aria-label="Buscar un emoji"
                placeholder="Buscar un emoji..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query ? (
                <button
                  className="search-clear"
                  aria-label="Limpiar búsqueda"
                  onClick={() => setQuery("")}
                >
                  <X size={15} />
                </button>
              ) : (
                <kbd>⌘ K</kbd>
              )}
            </div>
            <div className="categories" aria-label="Categorías de emojis">
              {CATEGORIES.map((item) => (
                <button
                  key={item.id}
                  className={category === item.id ? "active" : ""}
                  onClick={() => setCategory(item.id)}
                  title={item.label}
                >
                  {typeof item.icon === "string" ? (
                    <span className="category-emoji">{item.icon}</span>
                  ) : (
                    <item.icon size={17} />
                  )}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
            <div className="emoji-grid" aria-label="Lista de emojis">
              {emojis.length ? (
                emojis.map((emoji) => (
                  <button
                    key={emoji.id}
                    className={`emoji-button ${selected.includes(emoji.id) ? "selected" : ""}`}
                    title={emoji.name}
                    aria-label={emoji.name}
                    onClick={() => chooseEmoji(emoji)}
                  >
                    <EmojiIcon emoji={emoji} style={style} size={36} />
                    {selected.includes(emoji.id) && <i />}
                  </button>
                ))
              ) : (
                <div className="empty-search">
                  <Search size={28} />
                  <p>
                    {catalog
                      ? "No encontramos ese emoji."
                      : "Cargando tu biblioteca…"}
                  </p>
                  <span>Prueba con «gato», «fuego» o «amor».</span>
                </div>
              )}
            </div>
            <div className="library-footer">
              <span
                title={
                  catalog
                    ? `${catalog.kitchenCount} emojis de Google · ${catalog.art.length.toLocaleString("es-ES")} originales incluidos`
                    : "Catálogo local"
                }
              >
                <i />
                {catalog
                  ? `${catalog.pairs.length.toLocaleString("es-ES")} combinaciones`
                  : "Catálogo local"}
              </span>
              <button
                onClick={() => setModal("help")}
                aria-label="Información del catálogo"
              >
                <Info size={15} />
              </button>
            </div>
          </aside>

          <section className="center-column">
            <div className="panel mixer-panel">
              <div className="panel-heading mixer-heading">
                <div className="heading-title">
                  <WandSparkles size={19} />
                  <h2>El laboratorio</h2>
                </div>
                <div className="style-switch" aria-label="Estilo gráfico">
                  <button
                    className={style === "android" ? "active" : ""}
                    onClick={() => setStyle("android")}
                  >
                    <AndroidIcon size={17} />
                    Android
                  </button>
                  <button
                    className={style === "ios" ? "active" : ""}
                    onClick={() => setStyle("ios")}
                  >
                    <AppleIcon size={18} />
                    iOS
                  </button>
                </div>
              </div>
              <div className="mix-equation">
                <div className="ingredient-list">
                  {selection.map((emoji, index) => (
                    <React.Fragment key={`${emoji?.id || index}-${index}`}>
                      <div
                        className={`ingredient ${activeSlot === index ? "active" : ""}`}
                      >
                        <button
                          className="ingredient-main"
                          onClick={() =>
                            setActiveSlot(activeSlot === index ? null : index)
                          }
                          title={`Cambiar ${emoji?.name || "emoji"}`}
                        >
                          <EmojiIcon emoji={emoji} style={style} size={48} />
                          <span>{index + 1}</span>
                        </button>
                        <button
                          className="ingredient-remove"
                          aria-label={`Quitar ${emoji?.name || "emoji"}`}
                          onClick={() => removeEmoji(index)}
                        >
                          <X size={11} />
                        </button>
                      </div>
                      {index < selection.length - 1 && (
                        <Plus className="equation-plus" size={20} />
                      )}
                    </React.Fragment>
                  ))}
                  {selected.length < 2 &&
                    Array.from({ length: 2 - selected.length }, (_, index) => (
                      <React.Fragment key={`empty-${index}`}>
                        <div className="ingredient empty">
                          <button
                            onClick={() => {
                              setActiveSlot(selected.length + index);
                              setMobileLibrary(true);
                              searchRef.current?.focus();
                            }}
                            aria-label="Elegir emoji"
                          >
                            <Plus size={26} />
                          </button>
                        </div>
                        {index === 0 && selected.length === 0 && (
                          <Plus className="equation-plus" size={20} />
                        )}
                      </React.Fragment>
                    ))}
                  {selected.length > 0 && (
                    <Plus className="equation-plus" size={20} />
                  )}
                  <button
                    className="add-ingredient"
                    onClick={() => {
                      setActiveSlot(selected.length);
                      setMobileLibrary(true);
                      searchRef.current?.focus();
                    }}
                    title="Añadir otro emoji"
                  >
                    <Plus size={24} />
                    <span>Añadir</span>
                  </button>
                </div>
                <button
                  className="random-button"
                  onClick={randomize}
                  title="Sorprenderme con una combinación"
                >
                  <Shuffle size={17} />
                  <span>Sorprenderme</span>
                </button>
              </div>
              <div
                className={`preview-canvas ${background} ${transparent ? "" : "solid"} ${expanded ? "expanded" : ""}`}
              >
                <div className="canvas-top">
                  <span className="preview-label">
                    <span />
                    VISTA PREVIA
                  </span>
                  <button
                    className="canvas-icon"
                    aria-label={
                      expanded
                        ? "Cerrar vista ampliada"
                        : "Ampliar vista previa"
                    }
                    onClick={() => setExpanded(!expanded)}
                  >
                    {expanded ? <X size={17} /> : <Expand size={17} />}
                  </button>
                </div>
                <div className="canvas-glow" />
                {preview && selected.length > 0 ? (
                  <img
                    className={`main-sticker ${rendering ? "rendering" : ""}`}
                    src={preview}
                    alt={
                      selection.map((item) => item?.name).join(" + ") ||
                      "Vista previa del sticker"
                    }
                  />
                ) : (
                  <div className="empty-preview">
                    <Sparkles size={42} />
                    <h3>Tu próxima idea empieza aquí.</h3>
                    <p>Elige al menos dos emojis para mezclar.</p>
                  </div>
                )}
                <div className="canvas-bottom">
                  <span
                    className={`result-badge ${kind === "original" ? "original" : ""}`}
                    title={
                      official && kind === "local"
                        ? "Esta pareja existe en Google, pero el original no está incluido. Se muestra una composición local."
                        : kind === "original"
                          ? "Ilustración original de Google, incluida en tu ordenador."
                          : kind === "chain"
                            ? "Cadena local de pares adyacentes; usa las ilustraciones reales de Gboard incluidas cuando están disponibles."
                            : "Composición creada localmente con los emojis seleccionados."
                    }
                  >
                    {kind === "original" ? (
                      <CheckCircle2 size={13} />
                    ) : (
                      <Sparkles size={13} />
                    )}
                    <span>
                      {kind === "original"
                        ? "Fusión original de Google"
                        : kind === "chain"
                          ? `Cadena de fusiones · ${selected.length} emojis`
                          : style === "ios"
                            ? "Composición iOS"
                            : selected.length < 2
                              ? "Listo para crear"
                              : "Composición local"}
                    </span>
                  </span>
                  <div
                    className="background-options"
                    aria-label="Fondo de vista previa"
                  >
                    <button
                      className={
                        background === "checker"
                          ? "active checker-swatch"
                          : "checker-swatch"
                      }
                      aria-label="Fondo de transparencia"
                      onClick={() => setBackground("checker")}
                    />
                    <button
                      className={
                        background === "dark"
                          ? "active dark-swatch"
                          : "dark-swatch"
                      }
                      aria-label="Fondo oscuro"
                      onClick={() => setBackground("dark")}
                    />
                    <button
                      className={
                        background === "light"
                          ? "active light-swatch"
                          : "light-swatch"
                      }
                      aria-label="Fondo claro"
                      onClick={() => setBackground("light")}
                    />
                  </div>
                </div>
              </div>
              <div className="mixer-footer">
                <button
                  className="text-button clear-button"
                  onClick={() => {
                    setSelected([]);
                    setActiveSlot(null);
                  }}
                >
                  <Trash2 size={15} />
                  Limpiar
                </button>
                <span className="canvas-size">
                  {size} × {size} px <span>·</span>{" "}
                  {transparent ? "Transparente" : "Fondo blanco"}
                </span>
                <div className="mixer-actions">
                  <button
                    className="icon-button favorite-button"
                    aria-label={
                      isFavorite
                        ? "Quitar de favoritos"
                        : "Guardar en favoritos"
                    }
                    title={
                      isFavorite
                        ? "Quitar de favoritos"
                        : "Guardar en favoritos"
                    }
                    onClick={toggleFavorite}
                  >
                    <Star
                      size={18}
                      fill={isFavorite ? "currentColor" : "none"}
                    />
                  </button>
                  <button
                    className="copy-button"
                    onClick={copySticker}
                    disabled={selected.length < 2}
                  >
                    <Copy size={16} />
                    Copiar
                  </button>
                </div>
              </div>
            </div>

            <div className="panel inspiration-panel">
              <div className="inspiration-heading">
                <h2>
                  <Sparkles size={16} />
                  Un poco de inspiración
                </h2>
                <button onClick={() => setModal("explore")}>
                  Ver más
                  <ChevronRight size={15} />
                </button>
              </div>
              <div className="suggestions-row">
                {SUGGESTIONS.slice(0, 5).map((recipe) => (
                  <SuggestionCard
                    key={recipe.title}
                    recipe={recipe}
                    catalog={catalog}
                    style={style}
                    onClick={loadRecipe}
                  />
                ))}
              </div>
            </div>
          </section>

          <aside className="right-column">
            <div className="panel export-panel">
              <div className="panel-heading">
                <div className="heading-title">
                  <Download size={18} />
                  <h2>Exportar sticker</h2>
                </div>
                <span className="small-pill">LISTO PARA USAR</span>
              </div>
              <div className="export-body">
                <label className="field-label">¿Dónde lo vas a usar?</label>
                <div className="platform-grid">
                  {Object.entries(PLATFORMS).map(([id, item]) => (
                    <button
                      key={id}
                      className={platform === id ? "active" : ""}
                      onClick={() => changePlatform(id)}
                    >
                      <PlatformIcon platform={id} size={20} />
                      <span>{item.name}</span>
                      {platform === id && (
                        <Check size={13} className="platform-check" />
                      )}
                    </button>
                  ))}
                </div>
                <div className="format-heading">
                  <label className="field-label">Formato</label>
                  <span>
                    {format === "webp"
                      ? "Ligero y transparente"
                      : "Máxima calidad"}
                  </span>
                </div>
                <div className="format-switch">
                  <button
                    className={format === "png" ? "active" : ""}
                    onClick={() => setFormat("png")}
                  >
                    PNG<span>Sin pérdida</span>
                  </button>
                  <button
                    className={format === "webp" ? "active" : ""}
                    onClick={() => setFormat("webp")}
                  >
                    WebP<span>Recomendado</span>
                  </button>
                </div>
                <label className="field-label size-label" htmlFor="export-size">
                  Tamaño
                </label>
                <div className="select-wrap">
                  <Image size={16} />
                  <select
                    id="export-size"
                    value={size}
                    onChange={(event) => setSize(Number(event.target.value))}
                  >
                    <option value={256}>256 × 256 px</option>
                    <option value={300}>300 × 300 px</option>
                    <option value={408}>408 × 408 px</option>
                    <option value={512}>512 × 512 px</option>
                    <option value={618}>618 × 618 px</option>
                    <option value={1024}>1024 × 1024 px</option>
                  </select>
                  <ChevronDown size={16} />
                </div>
                <div className="toggle-row">
                  <div>
                    <span>Fondo transparente</span>
                    <small>Se adapta a cualquier chat.</small>
                  </div>
                  <Toggle
                    checked={transparent}
                    onChange={setTransparent}
                    label="Fondo transparente"
                  />
                </div>
                <div className="toggle-row outline-row">
                  <div>
                    <span>
                      Contorno blanco{" "}
                      <span className="optional-badge">OPCIONAL</span>
                    </span>
                  </div>
                  <Toggle
                    checked={outline}
                    onChange={setOutline}
                    label="Contorno blanco"
                  />
                </div>
                {format === "webp" && (
                  <div className="quality-row">
                    <label htmlFor="quality">Calidad</label>
                    <input
                      id="quality"
                      aria-label="Calidad WebP"
                      type="range"
                      min="60"
                      max="100"
                      value={quality}
                      onChange={(event) =>
                        setQuality(Number(event.target.value))
                      }
                    />
                    <span>{quality}%</span>
                  </div>
                )}
                <div className={`compatibility ${compatible ? "" : "warning"}`}>
                  <CheckCircle2 size={14} />
                  <span>
                    {compatible
                      ? currentPlatform.note
                      : `Para ${currentPlatform.name}: ${currentPlatform.note}`}
                  </span>
                </div>
                <button
                  className="primary-button download-button"
                  onClick={() => exportSticker()}
                  disabled={selected.length < 2 || !compatible}
                >
                  <ArrowDownToLine size={18} />
                  Descargar sticker
                  <ArrowRight size={17} />
                </button>
                <button
                  className="secondary-button save-folder-button"
                  onClick={saveToFolder}
                  disabled={selected.length < 2 || !compatible}
                >
                  <FolderOpen size={17} />
                  Guardar en carpeta
                </button>
              </div>
            </div>
            <div className="panel folder-panel">
              <div className="folder-icon">
                <Folder size={20} />
              </div>
              <div>
                <h3>Tu carpeta local</h3>
                <p title={folder?.name || "Descargas / Emoji Kitchen"}>
                  {folder?.name || "Descargas / Emoji Kitchen"}
                </p>
              </div>
              <button onClick={chooseFolder} title="Elegir carpeta local">
                <ChevronRight size={18} />
              </button>
            </div>
            <div className="privacy-note">
              <ShieldCheck size={15} />
              <span>
                Tus creaciones se quedan contigo.
                <br />
                <strong>Sin cuentas. Sin nube. Sin rastreo.</strong>
              </span>
            </div>
          </aside>
        </div>

        <footer className="page-footer">
          <span>
            <span className="footer-dot" />
            Hecho para jugar. Diseñado para crear.
          </span>
          <span>
            Inspirado en Google Emoji Kitchen <i>·</i> No afiliado a Google ni
            Apple.
          </span>
          <button onClick={() => setModal("help")}>
            Acerca del proyecto
            <ArrowUpRight size={13} />
          </button>
        </footer>
      </main>

      <button
        className="mobile-library-button"
        onClick={() => setMobileLibrary(!mobileLibrary)}
      >
        <Grid2X2 size={18} />
        Emojis
      </button>
      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.type === "error" ? (
            <Info size={18} />
          ) : toast.type === "info" ? (
            <Info size={18} />
          ) : (
            <CheckCircle2 size={18} />
          )}
          <span>{toast.message}</span>
          <button aria-label="Cerrar aviso" onClick={() => setToast(null)}>
            <X size={15} />
          </button>
        </div>
      )}

      {modal === "help" && (
        <Modal
          title="Un poco de magia, en tres pasos."
          subtitle="Todo se procesa en tu ordenador. No necesitas una cuenta."
          onClose={closeModal}
        >
          <div className="help-steps">
            <div>
              <span>1</span>
              <section>
                <h3>Elige tus ingredientes</h3>
                <p>
                  Busca entre{" "}
                  {catalog?.emojis.length.toLocaleString("es-ES") ||
                    "más de 1.900"}{" "}
                  emojis. Toca uno para añadirlo; toca una selección para
                  reemplazarla. Puedes mezclar hasta 8.
                </p>
              </section>
            </div>
            <div>
              <span>2</span>
              <section>
                <h3>Encuentra tu estilo</h3>
                <p>
                  Android usa las ilustraciones originales de Google cuando
                  están incluidas. iOS usa emojis de Apple en una composición
                  local. Para más de dos, encadenamos pares adyacentes y usamos
                  las fusiones reales de Gboard cuando están incluidas.
                </p>
              </section>
            </div>
            <div>
              <span>3</span>
              <section>
                <h3>Guárdalo y compártelo</h3>
                <p>
                  Exporta PNG o WebP con transparencia. WhatsApp usa WebP de 512
                  px; iMessage, PNG de 408 px; Signal y Telegram, 512 px. Elige
                  una carpeta local en Chrome o Edge.
                </p>
              </section>
            </div>
          </div>
          <div className="help-info">
            <Info size={19} />
            <p>
              El catálogo incluye{" "}
              {catalog?.pairs.length.toLocaleString("es-ES") || "144.345"}{" "}
              combinaciones de Google. Las fusiones no incluidas se representan
              con una composición local, sin conectar con Google. Puedes
              importar originales desde Ajustes o sincronizar el catálogo
              completo con <code>npm run sync-artwork</code>.
            </p>
          </div>
          <div className="sources">
            <span>Fuentes y créditos</span>
            <a
              href="https://github.com/xsalazar/emoji-kitchen-backend"
              target="_blank"
              rel="noreferrer"
            >
              Catálogo de Google
              <ArrowUpRight size={13} />
            </a>
            <a
              href="https://github.com/WhatsApp/stickers/blob/main/Android/README.md"
              target="_blank"
              rel="noreferrer"
            >
              Guía de WhatsApp
              <ArrowUpRight size={13} />
            </a>
            <a
              href="https://developer.apple.com/design/human-interface-guidelines/imessage-apps-and-stickers"
              target="_blank"
              rel="noreferrer"
            >
              Guía de Apple
              <ArrowUpRight size={13} />
            </a>
            <a
              href="https://support.signal.org/hc/en-us/articles/360031836512-Stickers"
              target="_blank"
              rel="noreferrer"
            >
              Guía de Signal
              <ArrowUpRight size={13} />
            </a>
          </div>
          <p className="rights-note">
            Las ilustraciones de Google y Apple pertenecen a sus respectivos
            titulares. Este proyecto es independiente y está pensado para uso
            personal.
          </p>
        </Modal>
      )}

      {modal === "explore" && (
        <Modal
          title="Un poco de inspiración."
          subtitle="Combinaciones originales de Google. Toca una para hacerla tuya."
          onClose={closeModal}
          wide
        >
          <div className="explore-grid">
            {SUGGESTIONS.map((recipe) => (
              <SuggestionCard
                key={recipe.title}
                recipe={recipe}
                catalog={catalog}
                style={style}
                onClick={loadRecipe}
                large
              />
            ))}
          </div>
        </Modal>
      )}

      {modal === "favorites" && (
        <Modal
          title="Mis creaciones"
          subtitle="Tus favoritos se guardan solo en este navegador, en tu ordenador."
          onClose={closeModal}
          wide
        >
          {favorites.length ? (
            <div className="explore-grid">
              {favorites.map((item) => (
                <div className="favorite-card" key={item.key}>
                  <SuggestionCard
                    recipe={{
                      ids: item.ids,
                      title: item.ids
                        .map((id) => findEmoji(catalog, id)?.name || id)
                        .join(" + "),
                      color: "#282333",
                    }}
                    catalog={catalog}
                    style={item.style}
                    onClick={(ids) => {
                      setStyle(item.style);
                      loadRecipe(ids);
                    }}
                    large
                  />
                  <button
                    className="favorite-remove"
                    aria-label="Eliminar favorito"
                    onClick={() =>
                      setFavorites((previous) =>
                        previous.filter((value) => value.key !== item.key),
                      )
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-favorites">
              <Heart size={44} />
              <h3>Tus ideas favoritas viven aquí.</h3>
              <p>
                Mezcla tus emojis y toca la estrella para guardar tu primera
                creación.
              </p>
              <button className="primary-button" onClick={closeModal}>
                Vamos a crear
                <Sparkles size={17} />
              </button>
            </div>
          )}
        </Modal>
      )}

      {modal === "settings" && (
        <Modal
          title="Tu espacio, tus reglas."
          subtitle="Ajustes locales. Nada se sube a ningún servidor."
          onClose={closeModal}
        >
          <div className="settings-section">
            <h3>
              <FolderOpen size={19} />
              Carpeta de destino
            </h3>
            <p>
              {folder
                ? `Carpeta seleccionada: ${folder.name}`
                : "Por defecto, los archivos se descargan en Descargas. Puedes elegir otra carpeta en Chrome o Edge."}
            </p>
            <button className="secondary-button" onClick={chooseFolder}>
              <FolderOpen size={17} />
              {folder ? "Cambiar carpeta" : "Elegir carpeta local"}
            </button>
          </div>
          <div className="settings-section">
            <h3>
              <Upload size={19} />
              Importar originales
            </h3>
            <p>
              Importa tus imágenes de Google Emoji Kitchen desde una carpeta
              local. Se reconocen nombres como <code>u1f431_u1f525.png</code>.
            </p>
            <button
              className="secondary-button"
              onClick={() => importRef.current?.click()}
            >
              <Upload size={17} />
              Seleccionar carpeta
            </button>
            <input
              ref={importRef}
              type="file"
              multiple
              webkitdirectory=""
              directory=""
              accept="image/png,image/webp"
              onChange={importArtwork}
              hidden
            />
            {importCount > 0 && (
              <span className="import-count">
                {importCount} originales importados en esta sesión.
              </span>
            )}
          </div>
          <div className="settings-section">
            <h3>
              <ShieldCheck size={19} />
              Privacidad por diseño
            </h3>
            <p>
              El catálogo, los emojis y las fusiones incluidas se sirven desde
              tu ordenador. No hay analítica, cuentas ni solicitudes externas al
              crear o exportar.
            </p>
          </div>
        </Modal>
      )}
    </div>
  );
}
