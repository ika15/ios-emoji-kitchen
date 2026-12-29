(() => {
  "use strict";

  const data = window.EMOJI_KITCHEN_DATA;
  if (!data || !Array.isArray(data.bases) || !Array.isArray(data.combinations)) {
    document.body.textContent = "No se pudieron cargar los datos de Emoji Kitchen.";
    return;
  }

  const STORAGE = {
    recents: "ek_web_recents_v1",
    favorites: "ek_web_favorites_v1",
    theme: "ek_web_theme_v1"
  };
  const MAX_RECENTS = 40;
  const PAGE_SIZE = 48;
  const PAGE_IDS = { all: "allPage", base: "basePage", creations: "creationsPage" };
  const CATEGORY_SEARCH = {
    "smileys & emotion": "sonrisas emoticonos caras emotion",
    "people & body": "personas cuerpo body",
    "animals & nature": "animales naturaleza nature",
    "food & drink": "comida bebida food drink",
    "travel & places": "viajes lugares travel places",
    activities: "actividades activities",
    objects: "objetos objects",
    symbols: "símbolos simbolos symbols",
    flags: "banderas flags"
  };

  const byId = (id) => document.getElementById(id);
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const normalize = (value) => String(value || "")
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/_/g, " ")
    .trim();
  const normalizeCode = (value) => String(value || "")
    .toLowerCase()
    .split("-")
    .filter((part) => part && part !== "fe0f")
    .join("-");
  const codeToEmoji = (code) => String(code || "")
    .split("-")
    .filter(Boolean)
    .map((part) => String.fromCodePoint(Number.parseInt(part, 16)))
    .join("");
  const emojiToCode = (emoji) => Array.from(String(emoji || ""))
    .map((character) => character.codePointAt(0).toString(16))
    .join("-");
  const charKey = (emoji) => normalizeCode(emojiToCode(emoji));
  const pairKey = (item) => `${charKey(item && item.left)}|${charKey(item && item.right)}`;
  const rowKey = (row) => `${normalizeCode(row[0])}|${normalizeCode(row[1])}`;
  const randomItem = (items) => items[Math.floor(Math.random() * items.length)];

  // Each compact row is [leftCode, rightCode, date, leftPath, rightPath].
  // Keeping codepoints here avoids duplicating the large metadata JSON in the web app.
  const rows = data.combinations.filter((row) => (
    Array.isArray(row) && row.length >= 5 && row[0] && row[1] && row[2] && row[3] && row[4]
  ));
  const bases = data.bases.map((base, index) => {
    const char = String(base.c || base.char || "");
    const keywords = Array.isArray(base.w) ? base.w : (base.keywords || []);
    const category = String(base.k || base.category || "other");
    const alt = String(base.a || base.alt || (keywords[0] || ""));
    const item = {
      char,
      category,
      keywords,
      alt,
      key: charKey(char),
      code: emojiToCode(char),
      index
    };
    item.search = normalize([
      char,
      item.code,
      category,
      CATEGORY_SEARCH[category] || "",
      alt,
      ...keywords
    ].join(" "));
    return item;
  }).filter((base) => base.char && base.key);
  const baseByKey = new Map();
  bases.forEach((base) => {
    if (!baseByKey.has(base.key)) baseByKey.set(base.key, base);
  });

  const pairIndex = new Map();
  const leftIndex = new Map();
  const rightIndex = new Map();
  rows.forEach((row, index) => {
    const leftKey = normalizeCode(row[0]);
    const rightKey = normalizeCode(row[1]);
    const key = `${leftKey}|${rightKey}`;
    // The generator already deduplicates; this also protects stored/legacy input.
    if (pairIndex.has(key)) return;
    pairIndex.set(key, index);
    if (!leftIndex.has(leftKey)) leftIndex.set(leftKey, []);
    if (!rightIndex.has(rightKey)) rightIndex.set(rightKey, []);
    leftIndex.get(leftKey).push(index);
    rightIndex.get(rightKey).push(index);
  });

  const rowItemCache = new Map();
  function itemFromRow(index) {
    if (!Number.isInteger(index) || !rows[index]) return null;
    if (rowItemCache.has(index)) return rowItemCache.get(index);
    const row = rows[index];
    const left = codeToEmoji(row[0]);
    const right = codeToEmoji(row[1]);
    const item = {
      id: rowKey(row),
      left,
      right,
      image: `https://www.gstatic.com/android/keyboard/emojikitchen/${row[2]}/u${row[3]}/u${row[3]}_u${row[4]}.png`,
      alt: `${left}-${right}`,
      storedAs: "left",
      rowIndex: index
    };
    // Only visible cards and saved items need object materialization.
    if (rowItemCache.size >= 1000) {
      rowItemCache.delete(rowItemCache.keys().next().value);
    }
    rowItemCache.set(index, item);
    return item;
  }

  function validItem(raw) {
    if (typeof raw === "number") return itemFromRow(raw);
    if (!raw || typeof raw !== "object") return null;
    const left = typeof raw.left === "string" ? raw.left : "";
    const right = typeof raw.right === "string" ? raw.right : "";
    const image = typeof raw.image === "string" ? raw.image : "";
    if (!left || !right || !image) return null;
    const item = {
      id: pairKey({ left, right }),
      left,
      right,
      image,
      alt: typeof raw.alt === "string" ? raw.alt : `${left}-${right}`,
      storedAs: raw.storedAs === "right" ? "right" : "left"
    };
    if (Number.isInteger(raw.rowIndex)) item.rowIndex = raw.rowIndex;
    return item;
  }

  function loadItems(key) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || "[]");
      if (!Array.isArray(parsed)) return [];
      const seen = new Set();
      return parsed.map(validItem).filter((item) => {
        if (!item || seen.has(pairKey(item))) return false;
        seen.add(pairKey(item));
        return true;
      });
    } catch (_) {
      return [];
    }
  }

  function saveItems(key, items) {
    try {
      const serializable = items.map((item) => ({
        id: item.id,
        left: item.left,
        right: item.right,
        image: item.image,
        alt: item.alt,
        storedAs: item.storedAs
      }));
      localStorage.setItem(key, JSON.stringify(serializable));
    } catch (_) {
      // Storage can be unavailable in private mode or under file://.
    }
  }

  function findPair(left, right) {
    const key = `${charKey(left)}|${charKey(right)}`;
    const index = pairIndex.get(key);
    return index === undefined ? null : itemFromRow(index);
  }

  const initial = findPair("😀", "☕") || (rows.length ? itemFromRow(0) : null);
  const state = {
    left: initial ? initial.left : "😀",
    right: initial ? initial.right : "☕",
    current: initial,
    page: "base",
    globalQuery: "",
    baseQuery: "",
    baseTarget: "left",
    pickerSide: "left",
    pickerQuery: "",
    recents: loadItems(STORAGE.recents),
    favorites: loadItems(STORAGE.favorites)
  };
  const gridLimits = { all: PAGE_SIZE, specific: PAGE_SIZE };
  let allResults = null;
  let specificResults = [];
  let toastTimer = 0;
  let pickerReturnFocus = null;

  function toast(message) {
    const node = byId("toast");
    node.textContent = message;
    node.classList.add("visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => node.classList.remove("visible"), 2600);
  }

  function isFavorite(item) {
    return Boolean(item && state.favorites.some((saved) => pairKey(saved) === pairKey(item)));
  }

  function recordRecent(item) {
    const valid = validItem(item);
    if (!valid) return;
    state.recents = [valid, ...state.recents.filter((saved) => pairKey(saved) !== pairKey(valid))].slice(0, MAX_RECENTS);
    saveItems(STORAGE.recents, state.recents);
  }

  function setPage(page, refresh = true) {
    if (!PAGE_IDS[page]) return;
    state.page = page;
    document.querySelectorAll("[data-action='page']").forEach((button) => {
      const selected = button.dataset.page === page;
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    Object.entries(PAGE_IDS).forEach(([name, id]) => {
      byId(id).hidden = name !== page;
    });
    if (!refresh) return;
    if (page === "all") renderAllCombinations();
    else if (page === "creations") renderSpecificCombinations();
    else renderBaseCollections();
  }

  function setImage(image, fallback, item, caption, emptyMessage) {
    if (!image || !fallback) return;
    const request = (Number(image.dataset.request) || 0) + 1;
    image.dataset.request = String(request);
    const isCurrentRequest = () => Number(image.dataset.request) === request;
    const showFallback = () => {
      if (!isCurrentRequest()) return;
      image.hidden = true;
      fallback.hidden = false;
      fallback.textContent = "✦";
      fallback.title = "Imagen no disponible";
      if (caption) {
        caption.textContent = item
          ? `Imagen no disponible · ${item.left} + ${item.right}`
          : (emptyMessage || "Imagen no disponible");
      }
    };
    const showImage = () => {
      if (!isCurrentRequest()) return;
      image.hidden = false;
      fallback.hidden = true;
      if (caption && item) caption.textContent = `${item.left} + ${item.right}`;
    };

    image.onerror = showFallback;
    image.onload = showImage;
    if (!item || !item.image) {
      image.removeAttribute("src");
      image.alt = "";
      showFallback();
      return;
    }
    image.alt = `${item.alt || "Combinación"} (${item.left} + ${item.right})`;
    image.hidden = false;
    fallback.hidden = true;
    image.src = item.image;
    if (image.complete && image.naturalWidth > 0) showImage();
  }

  function renderEquation() {
    const leftInput = byId("leftOperand");
    const rightInput = byId("rightOperand");
    if (document.activeElement !== leftInput) leftInput.value = state.left;
    if (document.activeElement !== rightInput) rightInput.value = state.right;
    byId("clearLeft").disabled = !state.left;
    byId("clearRight").disabled = !state.right;
    byId("clearCanvas").disabled = !(state.left || state.right || state.current);

    const current = state.current;
    const hasBoth = Boolean(state.left && state.right);
    const emptyMessage = hasBoth ? "No hay combinación real para este par" : "Completa los dos operandos";
    const caption = byId("resultCaption");
    // Set the equation immediately; image callbacks only replace it on load/error.
    caption.textContent = current ? `${current.left} + ${current.right}` : emptyMessage;
    setImage(byId("resultImage"), byId("resultFallback"), current, caption, emptyMessage);
    if (!current) caption.textContent = emptyMessage;
    byId("equationStatus").textContent = current ? "Combinación real" : (hasBoth ? "Par no disponible" : "Incompleto");
    byId("equationStatus").style.color = current ? "" : "var(--muted)";

    const favoriteButton = byId("favoriteCurrent");
    const favorite = isFavorite(current);
    favoriteButton.disabled = !current;
    favoriteButton.setAttribute("aria-pressed", String(favorite));
    favoriteButton.innerHTML = favorite ? "★ <span>Guardado</span>" : "☆ <span>Favorito</span>";
    byId("copyCurrent").disabled = !hasBoth;
    byId("copyCurrent").textContent = current ? "Copiar" : "Copiar ecuación";
    const openResult = byId("openResult");
    openResult.hidden = !current;
    if (current) openResult.href = current.image;
    byId("creationLeft").textContent = state.left || "❔";
    byId("catalogNote").textContent = `Catálogo completo: ${bases.length} emojis y ${rows.length.toLocaleString("es")} combinaciones orientadas. Escribe, pega o elige.`;
  }

  function comboCard(rawItem, horizontal = false) {
    const item = validItem(rawItem);
    if (!item) return null;
    const card = make("article", `combo-card${horizontal ? " horizontal-card" : ""}`);
    const select = make("button", "combo-select");
    select.type = "button";
    select.dataset.action = "select-combination";
    select.dataset.id = item.id;
    if (Number.isInteger(item.rowIndex)) select.dataset.rowIndex = String(item.rowIndex);
    select.setAttribute("aria-label", `Restaurar ${item.left} más ${item.right}`);

    const visual = make("span", "combo-visual");
    const image = make("img");
    image.decoding = "async";
    const fallback = make("span", "image-fallback", "✦");
    fallback.hidden = true;
    fallback.setAttribute("aria-hidden", "true");
    visual.append(image, fallback);
    select.append(visual, make("span", "combo-caption", `${item.left} + ${item.right}`));

    const favorite = make("button", `favorite-button${isFavorite(item) ? " is-favorite" : ""}`, isFavorite(item) ? "★" : "☆");
    favorite.type = "button";
    favorite.dataset.action = "toggle-favorite";
    favorite.dataset.id = item.id;
    favorite.setAttribute("aria-label", isFavorite(item) ? `Quitar ${item.left} más ${item.right} de favoritos` : `Guardar ${item.left} más ${item.right} en favoritos`);
    favorite.setAttribute("aria-pressed", String(isFavorite(item)));

    card.append(select, favorite);
    setImage(image, fallback, item);
    return card;
  }

  function findItem(id) {
    const stringId = String(id || "");
    const saved = [...state.recents, ...state.favorites].find((item) => (
      item.id === stringId || pairKey(item) === stringId
    ));
    if (saved) return saved;
    if (pairIndex.has(stringId)) return itemFromRow(pairIndex.get(stringId));
    const parts = stringId.split("|");
    if (parts.length === 2) return findPair(parts[0], parts[1]);
    return null;
  }

  function renderGrid(targetId, items, horizontal = false) {
    const target = byId(targetId);
    const cards = items.map((item) => comboCard(item, horizontal)).filter(Boolean);
    target.replaceChildren(...cards);
  }

  function baseSearchText(base) {
    return normalize([
      base.category,
      CATEGORY_SEARCH[base.category] || "",
      base.alt,
      ...base.keywords
    ].join(" "));
  }

  function rowSearchText(index) {
    const row = rows[index];
    const leftBase = baseByKey.get(normalizeCode(row[0]));
    const rightBase = baseByKey.get(normalizeCode(row[1]));
    const left = codeToEmoji(row[0]);
    const right = codeToEmoji(row[1]);
    const leftText = leftBase ? baseSearchText(leftBase) : "";
    const rightText = rightBase ? baseSearchText(rightBase) : "";
    const leftAlt = leftBase ? leftBase.alt : "";
    const rightAlt = rightBase ? rightBase.alt : "";
    return normalize([
      row[0],
      row[1],
      left,
      right,
      `${left} + ${right}`,
      `${row[0]}|${row[1]}`,
      leftText,
      rightText,
      `${leftAlt}-${rightAlt}`
    ].join(" "));
  }

  function filteredCombinationRows() {
    const query = normalize(state.globalQuery);
    if (!query) return null;

    // Most searches are emoji/keyword searches. Use the operand indexes instead
    // of scanning and rendering the complete catalog on every keystroke.
    const matchingBases = bases.filter((base) => base.search.includes(query));
    if (matchingBases.length) {
      const found = new Set();
      matchingBases.forEach((base) => {
        (leftIndex.get(base.key) || []).forEach((index) => found.add(index));
        (rightIndex.get(base.key) || []).forEach((index) => found.add(index));
      });
      return [...found].sort((a, b) => a - b);
    }

    // Pair searches and multi-keyword searches need the oriented row text.
    const matches = [];
    for (let index = 0; index < rows.length; index += 1) {
      if (rowSearchText(index).includes(query)) matches.push(index);
    }
    return matches;
  }

  function renderAllCombinations() {
    allResults = filteredCombinationRows();
    const total = allResults === null ? rows.length : allResults.length;
    const visibleCount = Math.min(gridLimits.all, total);
    const visible = Array.from({ length: visibleCount }, (_, offset) => (
      allResults === null ? offset : allResults[offset]
    ));
    renderGrid("allGrid", visible);
    byId("allCount").textContent = `${total.toLocaleString("es")} resultados · ${visibleCount.toLocaleString("es")} visibles`;
    byId("allEmpty").hidden = total !== 0;
    const more = byId("allMore");
    more.hidden = visibleCount >= total;
    more.textContent = `Mostrar más (${Math.min(PAGE_SIZE, total - visibleCount).toLocaleString("es")} restantes)`;
  }

  function renderSpecificCombinations() {
    const leftKey = charKey(state.left);
    specificResults = leftKey ? (leftIndex.get(leftKey) || []) : [];
    const visible = specificResults.slice(0, gridLimits.specific);
    renderGrid("specificGrid", visible);
    const empty = byId("specificEmpty");
    empty.hidden = specificResults.length !== 0;
    empty.textContent = state.left
      ? "No hay ejemplos para este emoji como operando izquierdo."
      : "Escribe o elige un emoji para ver sus ejemplos.";
    const more = byId("specificMore");
    more.hidden = visible.length >= specificResults.length;
    more.textContent = `Mostrar más (${Math.min(PAGE_SIZE, specificResults.length - visible.length).toLocaleString("es")} restantes)`;

    byId("creationsRecentSection").hidden = state.recents.length === 0;
    byId("creationsFavoriteSection").hidden = state.favorites.length === 0;
    renderGrid("creationsRecentGrid", state.recents);
    renderGrid("creationsFavoriteGrid", state.favorites);
  }

  function renderBaseTables() {
    const query = normalize(state.baseQuery);
    const categories = new Map();
    bases.forEach((base) => {
      const haystack = normalize([base.char, base.code, base.category, CATEGORY_SEARCH[base.category] || "", base.alt, ...base.keywords].join(" "));
      if (query && !haystack.includes(query)) return;
      if (!categories.has(base.category)) categories.set(base.category, []);
      categories.get(base.category).push(base);
    });

    const container = byId("baseCategories");
    container.replaceChildren();
    categories.forEach((categoryBases, category) => {
      const section = make("section", "base-category");
      section.append(make("h3", "", category));
      const grid = make("div", "emoji-grid");
      categoryBases.forEach((base) => {
        const button = make("button", "emoji-tile", base.char);
        button.type = "button";
        button.dataset.action = "select-base";
        button.dataset.char = base.char;
        button.dataset.key = base.key;
        button.setAttribute("aria-label", `Elegir ${base.char} como ${state.baseTarget === "right" ? "derecho" : "izquierdo"}, ${base.category}`);
        button.title = base.keywords.join(", ") || base.alt;
        grid.append(button);
      });
      section.append(grid);
      container.append(section);
    });
    byId("noBaseResults").hidden = categories.size !== 0;
  }

  function renderBaseTarget() {
    document.querySelectorAll("[data-action='base-target']").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.side === state.baseTarget));
    });
  }

  function renderBaseCollections() {
    byId("recentSection").hidden = state.recents.length === 0;
    byId("favoriteSection").hidden = state.favorites.length === 0;
    renderGrid("recentRow", state.recents, true);
    renderGrid("favoriteRow", state.favorites, true);
  }

  function renderPicker() {
    const query = normalize(state.pickerQuery);
    const filtered = bases.filter((base) => !query || base.search.includes(query));
    const grid = byId("pickerGrid");
    grid.replaceChildren();
    filtered.forEach((base) => {
      const button = make("button", "emoji-tile", base.char);
      button.type = "button";
      button.dataset.action = "pick-base";
      button.dataset.char = base.char;
      button.dataset.side = state.pickerSide;
      button.setAttribute("aria-label", `Elegir ${base.char} como operando ${state.pickerSide === "right" ? "derecho" : "izquierdo"}`);
      button.title = base.keywords.join(", ") || base.alt;
      grid.append(button);
    });
    byId("pickerStatus").textContent = `${filtered.length} de ${bases.length} emojis · operando ${state.pickerSide === "right" ? "derecho" : "izquierdo"}`;
    byId("pickerEmpty").hidden = filtered.length !== 0;
    document.querySelectorAll("[data-action='picker-side']").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.side === state.pickerSide));
    });
  }

  function renderAll() {
    renderEquation();
    renderBaseTables();
    renderBaseTarget();
    // Hidden pages are rendered when opened, avoiding unnecessary image requests.
    if (state.page === "all") renderAllCombinations();
    else if (state.page === "creations") renderSpecificCombinations();
    else renderBaseCollections();
    setPage(state.page, false);
  }

  function applySelection(item, shouldRecordRecent = true, page = null) {
    const valid = validItem(item);
    if (!valid) return;
    state.left = valid.left;
    state.right = valid.right;
    state.current = valid;
    if (page && PAGE_IDS[page]) state.page = page;
    byId("leftOperand").value = valid.left;
    byId("rightOperand").value = valid.right;
    gridLimits.specific = PAGE_SIZE;
    if (shouldRecordRecent) recordRecent(valid);
    renderAll();
  }

  function toggleFavorite(item) {
    const valid = validItem(item);
    if (!valid) return;
    if (isFavorite(valid)) {
      state.favorites = state.favorites.filter((saved) => pairKey(saved) !== pairKey(valid));
      toast("Eliminado de favoritos");
    } else {
      state.favorites = [valid, ...state.favorites.filter((saved) => pairKey(saved) !== pairKey(valid))];
      toast("Guardado en favoritos");
    }
    saveItems(STORAGE.favorites, state.favorites);
    renderAll();
  }

  function chooseBase(emoji, side) {
    const targetSide = side === "right" ? "right" : "left";
    const key = charKey(emoji);
    const candidates = (targetSide === "right" ? rightIndex : leftIndex).get(key) || [];
    if (!candidates.length) {
      toast(`No hay combinaciones disponibles para ${emoji} como ${targetSide === "right" ? "derecho" : "izquierdo"}`);
      return;
    }

    const other = targetSide === "left" ? state.right : state.left;
    let selectedIndex;
    let exactPair = false;
    if (other) {
      const pair = targetSide === "left"
        ? `${key}|${charKey(other)}`
        : `${charKey(other)}|${key}`;
      if (pairIndex.has(pair)) {
        selectedIndex = pairIndex.get(pair);
        exactPair = true;
      }
    }
    if (selectedIndex === undefined) {
      const currentKey = pairKey(state.current || {});
      const alternatives = candidates.filter((index) => rowKey(rows[index]) !== currentKey);
      selectedIndex = randomItem(alternatives.length ? alternatives : candidates);
    }
    applySelection(itemFromRow(selectedIndex), true, "creations");
    if (!exactPair && other) {
      toast(`${emoji} puesto como ${targetSide === "right" ? "derecho" : "izquierdo"}; se ajustó el otro operando para obtener un par real`);
    } else {
      toast(`${emoji} colocado como ${targetSide === "right" ? "derecho" : "izquierdo"}`);
    }
  }

  function selectBase(emoji) {
    chooseBase(emoji, state.baseTarget);
  }

  function randomRowIndex() {
    if (!rows.length) return -1;
    let index = Math.floor(Math.random() * rows.length);
    const currentKey = pairKey(state.current || {});
    if (rows.length > 1 && rowKey(rows[index]) === currentKey) index = (index + 1) % rows.length;
    return index;
  }

  function randomizeAll() {
    const index = randomRowIndex();
    if (index < 0) return toast("No hay combinaciones disponibles");
    applySelection(itemFromRow(index));
  }

  function randomizeLeft() {
    const currentLeft = charKey(state.left);
    const leftKeys = [...leftIndex.keys()].filter((key) => key && key !== currentLeft);
    if (!leftKeys.length) return toast("No hay otros emojis izquierdos disponibles");
    const newLeft = randomItem(leftKeys);
    const candidates = leftIndex.get(newLeft) || [];
    const preservingRight = state.right
      ? candidates.filter((index) => normalizeCode(rows[index][1]) === charKey(state.right))
      : [];
    let pool = preservingRight.length ? preservingRight : candidates;
    const currentKey = pairKey(state.current || {});
    const alternatives = pool.filter((index) => rowKey(rows[index]) !== currentKey);
    if (alternatives.length) pool = alternatives;
    applySelection(itemFromRow(randomItem(pool)));
  }

  function randomizeRight() {
    const candidates = leftIndex.get(charKey(state.left)) || [];
    if (!candidates.length) return toast("No hay combinaciones para este operando izquierdo");
    const currentKey = pairKey(state.current || {});
    const alternatives = candidates.filter((index) => rowKey(rows[index]) !== currentKey);
    applySelection(itemFromRow(randomItem(alternatives.length ? alternatives : candidates)));
  }

  function clearLeft() {
    state.left = "";
    state.current = null;
    byId("leftOperand").value = "";
    renderAll();
  }

  function clearRight() {
    state.right = "";
    state.current = null;
    byId("rightOperand").value = "";
    renderAll();
  }

  function clearCanvas() {
    state.left = "";
    state.right = "";
    state.current = null;
    byId("leftOperand").value = "";
    byId("rightOperand").value = "";
    renderAll();
    toast("Lienzo y operandos limpios");
  }

  function clearSearch(button) {
    const input = button.closest(".search-control")?.querySelector("input");
    if (!input) return;
    input.value = "";
    if (input.id === "globalSearch") {
      state.globalQuery = "";
      gridLimits.all = PAGE_SIZE;
      renderAllCombinations();
    } else if (input.id === "baseSearch") {
      state.baseQuery = "";
      renderBaseTables();
    }
    input.focus();
  }

  function openPicker(side) {
    pickerReturnFocus = document.activeElement;
    state.pickerSide = side === "right" ? "right" : "left";
    state.pickerQuery = "";
    byId("pickerSearch").value = "";
    renderPicker();
    const dialog = byId("emojiPicker");
    if (typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
    else dialog.setAttribute("open", "");
    window.setTimeout(() => byId("pickerSearch").focus(), 0);
  }

  function closePicker() {
    const dialog = byId("emojiPicker");
    if (typeof dialog.close === "function" && dialog.open) dialog.close();
    else dialog.removeAttribute("open");
    if (pickerReturnFocus && typeof pickerReturnFocus.focus === "function") pickerReturnFocus.focus();
  }

  function handleOperandInput(side, value) {
    state[side] = value;
    state.current = findPair(state.left, state.right);
    if (state.current) recordRecent(state.current);
    gridLimits.specific = PAGE_SIZE;
    renderEquation();
    if (state.page === "creations") renderSpecificCombinations();
  }

  function commitOperandInput() {
    const current = findPair(state.left, state.right);
    state.current = current;
    if (current) {
      state.left = current.left;
      state.right = current.right;
      recordRecent(current);
    }
    byId("leftOperand").value = state.left;
    byId("rightOperand").value = state.right;
    renderAll();
  }

  function fallbackCopy(text) {
    const textarea = make("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.left = "-9999px";
    document.body.append(textarea);
    textarea.select();
    const copied = typeof document.execCommand === "function" && document.execCommand("copy");
    textarea.remove();
    if (!copied) throw new Error("Copy command unavailable");
  }

  async function copyCurrent() {
    const item = state.current;
    const hasBoth = Boolean(state.left && state.right);
    const text = item ? item.image : (hasBoth ? `${state.left} + ${state.right}` : "");
    if (!text) return;
    try {
      if (item && navigator.clipboard && window.ClipboardItem) {
        const response = await fetch(item.image, { mode: "cors" });
        if (!response.ok) throw new Error("Image request failed");
        const blob = await response.blob();
        await navigator.clipboard.write([new ClipboardItem({ [blob.type || "image/png"]: blob })]);
        toast("Imagen copiada");
        return;
      }
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(text);
        toast(item ? "URL de la imagen copiada" : "Ecuación copiada; no hay imagen fusionada");
        return;
      }
      fallbackCopy(text);
      toast(item ? "URL de la imagen copiada" : "Ecuación copiada; no hay imagen fusionada");
    } catch (_) {
      try {
        fallbackCopy(text);
        toast(item ? "URL de la imagen copiada" : "Ecuación copiada; no hay imagen fusionada");
      } catch (_) {
        toast("No se pudo acceder al portapapeles; puedes abrir el PNG o copiar el texto manualmente");
      }
    }
  }

  function resetDemo() {
    Object.values(STORAGE).forEach((key) => {
      try { localStorage.removeItem(key); } catch (_) { /* Ignore unavailable storage. */ }
    });
    state.left = initial ? initial.left : "😀";
    state.right = initial ? initial.right : "☕";
    state.current = initial;
    state.globalQuery = "";
    state.baseQuery = "";
    state.baseTarget = "left";
    state.page = "base";
    state.recents = [];
    state.favorites = [];
    gridLimits.all = PAGE_SIZE;
    gridLimits.specific = PAGE_SIZE;
    byId("globalSearch").value = "";
    byId("baseSearch").value = "";
    byId("leftOperand").value = state.left;
    byId("rightOperand").value = state.right;
    applyTheme("dark");
    renderAll();
    toast("Prototipo reiniciado");
  }

  function applyTheme(theme) {
    const selected = theme === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = selected;
    byId("themeButton").setAttribute("aria-label", selected === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro");
    try { localStorage.setItem(STORAGE.theme, selected); } catch (_) { /* Ignore unavailable storage. */ }
  }

  document.addEventListener("click", (event) => {
    const button = event.target && event.target.closest ? event.target.closest("[data-action]") : null;
    if (!button) return;
    const action = button.dataset.action;
    if (action === "page") setPage(button.dataset.page);
    else if (action === "select-base") selectBase(button.dataset.char);
    else if (action === "pick-base") {
      chooseBase(button.dataset.char, button.dataset.side);
      closePicker();
    } else if (action === "open-picker") openPicker(button.dataset.side);
    else if (action === "close-picker") closePicker();
    else if (action === "picker-side") {
      state.pickerSide = button.dataset.side === "right" ? "right" : "left";
      renderPicker();
    } else if (action === "clear-picker-search") {
      state.pickerQuery = "";
      byId("pickerSearch").value = "";
      renderPicker();
      byId("pickerSearch").focus();
    } else if (action === "base-target") {
      state.baseTarget = button.dataset.side === "right" ? "right" : "left";
      renderBaseTarget();
      renderBaseTables();
    } else if (action === "select-combination") {
      const item = findItem(button.dataset.id);
      if (item) applySelection(item);
    } else if (action === "toggle-favorite") {
      const item = findItem(button.dataset.id);
      if (item) toggleFavorite(item);
    } else if (action === "favorite-current") toggleFavorite(state.current);
    else if (action === "random-all") randomizeAll();
    else if (action === "random-left") randomizeLeft();
    else if (action === "random-right") randomizeRight();
    else if (action === "clear-left") clearLeft();
    else if (action === "clear-right") clearRight();
    else if (action === "clear-canvas") clearCanvas();
    else if (action === "clear-search") clearSearch(button);
    else if (action === "copy-current") copyCurrent();
    else if (action === "reset-demo") resetDemo();
    else if (action === "toggle-theme") applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    else if (action === "more-all") {
      gridLimits.all += PAGE_SIZE;
      renderAllCombinations();
    } else if (action === "more-specific") {
      gridLimits.specific += PAGE_SIZE;
      renderSpecificCombinations();
    }
  });

  byId("globalSearch").addEventListener("input", (event) => {
    state.globalQuery = event.target.value;
    gridLimits.all = PAGE_SIZE;
    if (state.globalQuery && state.page !== "all") setPage("all");
    renderAllCombinations();
  });

  byId("baseSearch").addEventListener("input", (event) => {
    state.baseQuery = event.target.value;
    renderBaseTables();
  });

  byId("pickerSearch").addEventListener("input", (event) => {
    state.pickerQuery = event.target.value;
    renderPicker();
  });

  ["left", "right"].forEach((side) => {
    const input = byId(`${side}Operand`);
    input.addEventListener("input", (event) => handleOperandInput(side, event.target.value));
    input.addEventListener("change", commitOperandInput);
  });

  byId("emojiPicker").addEventListener("cancel", (event) => {
    event.preventDefault();
    closePicker();
  });

  document.querySelector(".tabs").addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const tabs = [...document.querySelectorAll("[data-action='page']")];
    const currentIndex = tabs.indexOf(document.activeElement);
    let nextIndex = currentIndex;
    if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabs.length - 1;
    else nextIndex = (currentIndex + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    tabs[nextIndex].focus();
    setPage(tabs[nextIndex].dataset.page);
  });

  let savedTheme = null;
  try { savedTheme = localStorage.getItem(STORAGE.theme); } catch (_) { /* Ignore unavailable storage. */ }
  const preferredTheme = savedTheme || (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  applyTheme(preferredTheme);
  renderAll();
})();
