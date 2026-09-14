'use strict';

/* ==========================================================================
   CONSTANTES
   ========================================================================== */

// Atajos de teclado para abrir el formulario de cada categoría de evento.
const SHORTCUTS = {
  a: 'ataque',
  d: 'defensa',
  t: 'portero'
};

// Duración asumida de un fotograma (usada para el avance/retroceso fotograma
// a fotograma, ya que la API nativa del <video> no expone la tasa de
// fotogramas real del archivo cargado).
const FRAME_DURATION_SECONDS = 1 / 25;

// Resolución de video asumida si videoWidth/videoHeight aún no están disponibles.
const BOARD_DEFAULT_VIDEO_WIDTH = 640;
const BOARD_DEFAULT_VIDEO_HEIGHT = 360;

const STORAGE_KEY = 'hb_tagging_session_v2';

const EVENT_TYPE_LABELS = {
  ataque: 'Ataque',
  defensa: 'Defensa',
  portero: 'Actuación del portero'
};

const EVENT_TYPE_MODAL_TITLES = {
  ataque: 'Nuevo evento de ataque',
  defensa: 'Nuevo evento de defensa',
  portero: 'Actuación del portero'
};

const EQUIPO_OPTIONS = ['local', 'visitante'];

// Zonas de lanzamiento (6m / 9m) y zona de lanzamiento relacionada del portero.
const ZONA_TIRO_OPTIONS = [
  'central', 'pivote', 'lateral derecho', 'lateral izquierdo', 'extremo derecho', 'extremo izquierdo'
];

const ZONA_ROBO_OPTIONS = [
  'zona central', 'zona lateral derecho', 'pivote', 'zona lateral izquierdo', 'zona extremo derecho', 'zona extremo izquierdo'
];

const ZONA_BLOCAJE_OPTIONS = ['zona central', 'zona lateral derecho', 'zona lateral izquierdo'];

const REACCION_PORTERO_OPTIONS = ['parada', 'desviado', 'gol recibido', 'sin reacción necesaria'];

/* ==========================================================================
   ESQUEMA DE ACCIONES: DEFENSA Y ATAQUE
   ========================================================================== */

// Lista de acciones disponibles por categoría, en el orden en que aparecen
// en el formulario. `key` es el identificador interno; `label` es el texto
// en español que se muestra y se exporta.
const ACTION_DEFS = {
  defensa: [
    { key: 'repliegue_defensivo', label: 'Repliegue defensivo' },
    { key: 'tipo_defensa', label: 'Tipo de defensa' },
    { key: 'situacion_1x1_defensiva', label: 'Situación 1x1 (defensa)' },
    { key: 'falta_reglamento_defensiva', label: 'Falta al reglamento (defensa)' },
    { key: 'robo_de_balon', label: 'Robo de balón' },
    { key: 'blocaje', label: 'Blocaje' }
  ],
  ataque: [
    { key: 'contraataque', label: 'Contraataque' },
    { key: 'situacion_1x1_ofensiva', label: 'Situación 1x1 (ataque)' },
    { key: 'juego_con_pivote', label: 'Juego con pivote' },
    { key: 'permuta', label: 'Permuta' },
    { key: 'desdoble', label: 'Desdoble' },
    { key: 'cruce_y_correspondencia', label: 'Cruce y correspondencia' },
    { key: 'lanzamiento_6m', label: 'Lanzamiento de 6 m' },
    { key: 'lanzamiento_9m', label: 'Lanzamiento de 9 m' },
    { key: 'lanzamiento_7m', label: 'Lanzamiento de 7 m' },
    { key: 'falta_reglamento_ofensiva', label: 'Falta al reglamento (ataque)' },
    { key: 'perdida_balon_ataque', label: 'Pérdida de balón al ataque' }
  ]
};

const ACTION_LABEL_BY_KEY = {};
const ACTION_KEY_BY_LABEL = {};
Object.values(ACTION_DEFS).flat().forEach(({ key, label }) => {
  ACTION_LABEL_BY_KEY[key] = label;
  ACTION_KEY_BY_LABEL[label] = key;
});

// Campos específicos por acción. Cada campo:
// { key, label, kind: 'text'|'number'|'select', options?, required, allowEmpty?, placeholder? }
const ACTION_FIELD_SCHEMAS = {
  // ---- DEFENSA ----
  repliegue_defensivo: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Jugador', kind: 'text', required: false, placeholder: 'opcional' },
    { key: 'resultado', label: 'Resultado', kind: 'select', required: true,
      options: ['se recupera el balón', 'no se recupera el balón', 'se hace falta', 'hay sanción por falta'] }
  ],
  tipo_defensa: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'sistema', label: 'Sistema de defensa', kind: 'select', required: true,
      options: ['5:1', '6:0', '4:2', '3:2:1', '3:3', 'Personal', 'Personal todos'] }
  ],
  situacion_1x1_defensiva: [
    { key: 'equipo', label: 'Equipo del defensor', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Defensor', kind: 'text', required: true, placeholder: 'Nombre o número' },
    { key: 'jugador_rival', label: 'Atacante rival', kind: 'text', required: false, placeholder: 'opcional' },
    { key: 'resultado', label: 'Resultado', kind: 'select', options: ['gana', 'pierde'], required: true }
  ],
  falta_reglamento_defensiva: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Jugador', kind: 'text', required: true, placeholder: 'Nombre o número' },
    { key: 'sancion', label: 'Sanción', kind: 'select', required: true,
      options: ['amonestación', 'exclusión', 'descalificación'] }
  ],
  robo_de_balon: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Jugador', kind: 'text', required: false, placeholder: 'opcional' },
    { key: 'zona', label: 'Zona', kind: 'select', options: ZONA_ROBO_OPTIONS, required: true }
  ],
  blocaje: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Jugador', kind: 'text', required: false, placeholder: 'opcional' },
    { key: 'zona', label: 'Zona', kind: 'select', options: ZONA_BLOCAJE_OPTIONS, required: true }
  ],

  // ---- ATAQUE ----
  contraataque: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Jugador', kind: 'text', required: false, placeholder: 'opcional' },
    { key: 'resultado', label: 'Resultado', kind: 'select', options: ['gol', 'error'], required: true },
    { key: 'ola', label: 'Ola de contraataque', kind: 'select', options: ['1:5', '2:4'], required: false, allowEmpty: true }
  ],
  situacion_1x1_ofensiva: [
    { key: 'equipo', label: 'Equipo del atacante', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Atacante', kind: 'text', required: true, placeholder: 'Nombre o número' },
    { key: 'jugador_rival', label: 'Defensor rival', kind: 'text', required: false, placeholder: 'opcional' },
    { key: 'resultado', label: 'Resultado', kind: 'select', options: ['gana', 'pierde'], required: true }
  ],
  juego_con_pivote: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Jugador', kind: 'text', required: false, placeholder: 'opcional' },
    { key: 'resultado', label: 'Resultado', kind: 'select', options: ['buen pase', 'mal pase'], required: true }
  ],
  permuta: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Jugador(es)', kind: 'text', required: false, placeholder: 'opcional' },
    { key: 'resultado', label: 'Resultado', kind: 'select', required: true,
      options: ['se hace la permuta', 'se rompe la permuta', 'se logra lanzar'] }
  ],
  desdoble: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Jugador', kind: 'text', required: false, placeholder: 'opcional' },
    { key: 'resultado', label: 'Resultado', kind: 'select', options: ['genera superioridad', 'no genera superioridad'], required: true }
  ],
  cruce_y_correspondencia: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Jugador', kind: 'text', required: false, placeholder: 'opcional' },
    { key: 'resultado', label: 'Resultado', kind: 'select', required: true,
      options: ['si cruza no corresponde', 'no cruza y corresponde', 'si cruza y corresponde', 'se genera ventaja del cruce'] }
  ],
  lanzamiento_6m: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Lanzador', kind: 'text', required: true, placeholder: 'Nombre o número' },
    { key: 'zona', label: 'Zona', kind: 'select', options: ZONA_TIRO_OPTIONS, required: true },
    { key: 'resultado', label: 'Resultado', kind: 'select', options: ['gol', 'fallo'], required: true }
  ],
  lanzamiento_9m: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Lanzador', kind: 'text', required: true, placeholder: 'Nombre o número' },
    { key: 'zona', label: 'Zona', kind: 'select', options: ZONA_TIRO_OPTIONS, required: true },
    { key: 'resultado', label: 'Resultado', kind: 'select', options: ['gol', 'fallo'], required: true }
  ],
  lanzamiento_7m: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Lanzador', kind: 'text', required: true, placeholder: 'Nombre o número' },
    { key: 'resultado', label: 'Resultado', kind: 'select', options: ['gol', 'fallo'], required: true }
  ],
  falta_reglamento_ofensiva: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Jugador', kind: 'text', required: true, placeholder: 'Nombre o número' },
    { key: 'tipo_falta', label: 'Tipo de falta', kind: 'select', options: ['doble bote', 'pasos'], required: true }
  ],
  perdida_balon_ataque: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Jugador', kind: 'text', required: false, placeholder: 'opcional' },
    { key: 'zona_cancha', label: 'Zona de cancha', kind: 'select', options: ['cancha propia', 'cancha contraria'], required: true },
    { key: 'causa', label: 'Causa', kind: 'select', options: ['mal pase', 'mala toma de decisión'], required: true }
  ]
};

// Campos fijos para el tipo de evento "portero" (no usa selector de acción).
const PORTERO_FIELDS = [
  { key: 'portero', label: 'Portero', kind: 'text', required: true, placeholder: 'Nombre o número' },
  { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
  { key: 'zona_lanzamiento_relacionada', label: 'Zona de lanzamiento relacionada', kind: 'select', options: ZONA_TIRO_OPTIONS, required: false, allowEmpty: true },
  { key: 'reaccion', label: 'Reacción', kind: 'select', options: REACCION_PORTERO_OPTIONS, required: true }
];

// Todas las columnas posibles del CSV, en el orden en el que se exportarán.
const CSV_COLUMNS = [
  'tipo_evento', 'marca_tiempo', 'accion', 'equipo', 'jugador', 'jugador_rival',
  'resultado', 'zona', 'sistema', 'sancion', 'ola', 'tipo_falta', 'zona_cancha', 'causa',
  'portero', 'zona_lanzamiento_relacionada', 'reaccion'
];

const JSON_GROUP_KEYS = {
  ataque: 'ataque',
  defensa: 'defensa',
  portero: 'porteros'
};

/* ==========================================================================
   ESTADO
   ========================================================================== */

const state = {
  events: [],
  meta: { homeTeam: '', awayTeam: '', matchDate: '' },
  videoFileName: '',
  whiteboardDrawings: []
};

let editingEventId = null;

// Estado de la sesión de dibujo actualmente abierta en la pizarra (no persistido).
let boardBackgroundCanvas = null;
let boardStrokes = [];
let boardCurrentStroke = null;
let boardActiveTool = 'lapiz';
let boardActiveColor = '#e5534b';
let boardActiveSize = 4;
let boardOpenTimestampSeconds = 0;
let boardSaveCounter = 0;

/* ==========================================================================
   ELEMENTOS DEL DOM
   ========================================================================== */

const videoPlayer = document.getElementById('video-player');
const videoFileInput = document.getElementById('video-file-input');
const videoFileNameLabel = document.getElementById('video-file-name');
const currentTimeLabel = document.getElementById('current-time');
const durationTimeLabel = document.getElementById('duration-time');
const btnPlayPause = document.getElementById('btn-play-pause');
const btnFrameBack = document.getElementById('btn-frame-back');
const btnFrameFwd = document.getElementById('btn-frame-fwd');
const speedButtons = document.querySelectorAll('.btn-speed');

const eventButtons = document.querySelectorAll('.btn-event');
const eventsTableBody = document.getElementById('events-table-body');
const eventsEmptyMsg = document.getElementById('events-empty-msg');
const eventCountLabel = document.getElementById('event-count');

const btnExportCsv = document.getElementById('btn-export-csv');
const btnExportJson = document.getElementById('btn-export-json');

const modalEvent = document.getElementById('modal-event');
const modalEventTitle = document.getElementById('modal-event-title');
const formEvent = document.getElementById('form-event');
const eventIdField = document.getElementById('event-id');
const eventTypeField = document.getElementById('event-type');
const eventTimestampField = document.getElementById('event-timestamp');
const eventDynamicFields = document.getElementById('event-dynamic-fields');
const btnCancelEvent = document.getElementById('btn-cancel-event');

const btnSessionMeta = document.getElementById('btn-session-meta');
const modalSessionMeta = document.getElementById('modal-session-meta');
const formSessionMeta = document.getElementById('form-session-meta');
const metaHomeTeam = document.getElementById('meta-home-team');
const metaAwayTeam = document.getElementById('meta-away-team');
const metaMatchDate = document.getElementById('meta-match-date');
const btnCloseMeta = document.getElementById('btn-close-meta');

const btnOpenWhiteboard = document.getElementById('btn-open-whiteboard');
const modalWhiteboard = document.getElementById('modal-whiteboard');
const boardTimestampDisplay = document.getElementById('board-timestamp-display');
const boardCanvas = document.getElementById('board-canvas');
const boardToolButtons = document.querySelectorAll('.btn-board-tool');
const boardColorSwatches = document.querySelectorAll('.btn-color-swatch');
const boardColorPicker = document.getElementById('board-color-picker');
const boardSizeRange = document.getElementById('board-size-range');
const btnBoardUndo = document.getElementById('btn-board-undo');
const btnBoardClear = document.getElementById('btn-board-clear');
const btnCancelWhiteboard = document.getElementById('btn-cancel-whiteboard');
const btnSaveWhiteboard = document.getElementById('btn-save-whiteboard');
const boardGalleryGrid = document.getElementById('board-gallery-grid');
const boardGalleryEmptyMsg = document.getElementById('board-gallery-empty-msg');

const toastEl = document.getElementById('toast');

/* ==========================================================================
   UTILIDADES
   ========================================================================== */

function generateId() {
  return 'ev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}

// Convierte segundos (float) al formato mm:ss.mmm
function formatTime(totalSeconds) {
  if (!isFinite(totalSeconds) || totalSeconds < 0) totalSeconds = 0;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const millis = Math.round((totalSeconds - Math.floor(totalSeconds)) * 1000);
  return String(minutes).padStart(2, '0') + ':' +
         String(seconds).padStart(2, '0') + '.' +
         String(millis).padStart(3, '0');
}

// Convierte "mm:ss.mmm" a segundos (float). Devuelve null si el formato es inválido.
function parseTime(text) {
  const match = /^(\d{1,3}):([0-5]?\d)(?:\.(\d{1,3}))?$/.exec((text || '').trim());
  if (!match) return null;
  const minutes = parseInt(match[1], 10);
  const seconds = parseInt(match[2], 10);
  const millisRaw = match[3] || '0';
  const millis = parseInt(millisRaw.padEnd(3, '0'), 10);
  return minutes * 60 + seconds + millis / 1000;
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toastEl.classList.add('hidden'), 2200);
}

function isTypingInField() {
  const tag = document.activeElement && document.activeElement.tagName;
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
}

function csvEscape(value) {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\n;]/.test(str)) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function sanitizeFileNamePart(text) {
  return (text || '').trim().replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '') || 'sin_definir';
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function buildExportBaseName() {
  const home = sanitizeFileNamePart(state.meta.homeTeam || 'local');
  const away = sanitizeFileNamePart(state.meta.awayTeam || 'visitante');
  const date = state.meta.matchDate || new Date().toISOString().slice(0, 10);
  return `${home}_vs_${away}_${date}`;
}

/* ==========================================================================
   PERSISTENCIA LOCAL (localStorage)
   ========================================================================== */

function persistState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      events: state.events,
      meta: state.meta
    }));
  } catch (err) {
    console.warn('No se pudo guardar la sesión en el almacenamiento local:', err);
  }
}

function restoreState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.events)) state.events = parsed.events;
    if (parsed.meta) state.meta = Object.assign(state.meta, parsed.meta);
  } catch (err) {
    console.warn('No se pudo restaurar la sesión guardada:', err);
  }
}

/* ==========================================================================
   VIDEO: CARGA Y CONTROLES
   ========================================================================== */

videoFileInput.addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  videoPlayer.src = url;
  state.videoFileName = file.name;
  videoFileNameLabel.textContent = file.name;
});

videoPlayer.addEventListener('loadedmetadata', () => {
  durationTimeLabel.textContent = formatTime(videoPlayer.duration);
  updateTimeDisplay();
});

videoPlayer.addEventListener('timeupdate', updateTimeDisplay);

function updateTimeDisplay() {
  currentTimeLabel.textContent = formatTime(videoPlayer.currentTime || 0);
}

function togglePlayPause() {
  if (!videoPlayer.src) return;
  if (videoPlayer.paused) {
    videoPlayer.play();
  } else {
    videoPlayer.pause();
  }
}

videoPlayer.addEventListener('play', () => { btnPlayPause.textContent = '⏸ Pausar'; });
videoPlayer.addEventListener('pause', () => { btnPlayPause.textContent = '▶ Reproducir'; });

btnPlayPause.addEventListener('click', togglePlayPause);

function stepFrame(direction) {
  if (!videoPlayer.src) return;
  videoPlayer.pause();
  const next = (videoPlayer.currentTime || 0) + direction * FRAME_DURATION_SECONDS;
  videoPlayer.currentTime = Math.max(0, Math.min(next, videoPlayer.duration || next));
}

btnFrameBack.addEventListener('click', () => stepFrame(-1));
btnFrameFwd.addEventListener('click', () => stepFrame(1));

speedButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const speed = parseFloat(btn.dataset.speed);
    videoPlayer.playbackRate = speed;
    speedButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

/* ==========================================================================
   FORMULARIO DE EVENTO: CONSTRUCCIÓN DINÁMICA DE CAMPOS
   ========================================================================== */

// Crea el elemento de formulario (wrapper + label + input/select) para un
// campo dado, opcionalmente prefijado con un valor existente.
function createFieldWrapper(field, existingValue) {
  const wrapper = document.createElement('div');
  wrapper.className = 'form-field';

  const label = document.createElement('label');
  label.setAttribute('for', 'field-' + field.key);
  label.textContent = field.label + (field.required ? ' *' : '');
  wrapper.appendChild(label);

  let input;
  if (field.kind === 'select') {
    input = document.createElement('select');
    input.id = 'field-' + field.key;
    input.name = field.key;
    if (field.allowEmpty || !field.required) {
      const emptyOpt = document.createElement('option');
      emptyOpt.value = '';
      emptyOpt.textContent = '— sin especificar —';
      input.appendChild(emptyOpt);
    }
    field.options.forEach((opt) => {
      const optionEl = document.createElement('option');
      optionEl.value = opt;
      optionEl.textContent = opt;
      input.appendChild(optionEl);
    });
  } else {
    input = document.createElement('input');
    input.type = field.kind === 'number' ? 'number' : 'text';
    input.id = 'field-' + field.key;
    input.name = field.key;
    if (field.placeholder) input.placeholder = field.placeholder;
  }
  if (field.required) input.required = true;

  if (existingValue !== undefined && existingValue !== null) {
    input.value = existingValue;
  }

  wrapper.appendChild(input);
  return wrapper;
}

function renderPorteroFields(existingFields) {
  eventDynamicFields.innerHTML = '';
  PORTERO_FIELDS.forEach((field) => {
    eventDynamicFields.appendChild(createFieldWrapper(field, existingFields && existingFields[field.key]));
  });
}

// Construye el selector de "Acción" para Ataque/Defensa y, debajo, los
// campos específicos de la acción actualmente seleccionada. Al cambiar la
// acción, los campos específicos se reconstruyen desde cero.
function renderAccionSelector(eventType, existingFields) {
  eventDynamicFields.innerHTML = '';

  const accionOptions = ACTION_DEFS[eventType];
  const accionWrapper = document.createElement('div');
  accionWrapper.className = 'form-field';

  const accionLabel = document.createElement('label');
  accionLabel.setAttribute('for', 'field-accion');
  accionLabel.textContent = 'Acción *';
  accionWrapper.appendChild(accionLabel);

  const accionSelect = document.createElement('select');
  accionSelect.id = 'field-accion';
  accionSelect.name = 'accion';
  accionSelect.required = true;
  accionOptions.forEach(({ key, label }) => {
    const optionEl = document.createElement('option');
    optionEl.value = key;
    optionEl.textContent = label;
    accionSelect.appendChild(optionEl);
  });
  accionWrapper.appendChild(accionSelect);
  eventDynamicFields.appendChild(accionWrapper);

  const accionFieldsContainer = document.createElement('div');
  accionFieldsContainer.id = 'accion-fields-container';
  eventDynamicFields.appendChild(accionFieldsContainer);

  const initialKey = existingFields ? ACTION_KEY_BY_LABEL[existingFields.accion] : accionOptions[0].key;
  accionSelect.value = initialKey || accionOptions[0].key;

  renderAccionSpecificFields(accionSelect.value, existingFields);

  accionSelect.addEventListener('change', () => {
    renderAccionSpecificFields(accionSelect.value, null);
  });
}

function renderAccionSpecificFields(accionKey, existingFields) {
  const container = document.getElementById('accion-fields-container');
  container.innerHTML = '';
  const schema = ACTION_FIELD_SCHEMAS[accionKey];
  schema.forEach((field) => {
    container.appendChild(createFieldWrapper(field, existingFields && existingFields[field.key]));
  });
}

function buildDynamicFields(eventType, existingFields) {
  if (eventType === 'portero') {
    renderPorteroFields(existingFields);
  } else {
    renderAccionSelector(eventType, existingFields);
  }
}

/* ==========================================================================
   FORMULARIO DE EVENTO: APERTURA / ENVÍO
   ========================================================================== */

function openEventForm(eventType, existingEvent) {
  editingEventId = existingEvent ? existingEvent.id : null;
  eventTypeField.value = eventType;
  eventIdField.value = editingEventId || '';
  modalEventTitle.textContent = existingEvent
    ? 'Editar: ' + EVENT_TYPE_LABELS[eventType]
    : EVENT_TYPE_MODAL_TITLES[eventType];

  const timestampSeconds = existingEvent
    ? existingEvent.timestampSeconds
    : (videoPlayer.src ? videoPlayer.currentTime : 0);

  if (!existingEvent && videoPlayer.src) {
    videoPlayer.pause();
  }

  eventTimestampField.value = formatTime(timestampSeconds);
  buildDynamicFields(eventType, existingEvent ? existingEvent.fields : null);

  modalEvent.classList.remove('hidden');
  const firstInput = eventDynamicFields.querySelector('input, select') || eventTimestampField;
  setTimeout(() => firstInput.focus(), 0);
}

function closeEventForm() {
  modalEvent.classList.add('hidden');
  formEvent.reset();
  editingEventId = null;
}

btnCancelEvent.addEventListener('click', closeEventForm);

modalEvent.addEventListener('click', (e) => {
  if (e.target === modalEvent) closeEventForm();
});

eventButtons.forEach((btn) => {
  btn.addEventListener('click', () => openEventForm(btn.dataset.eventType));
});

formEvent.addEventListener('submit', (e) => {
  e.preventDefault();
  const eventType = eventTypeField.value;
  const timestampSeconds = parseTime(eventTimestampField.value);
  if (timestampSeconds === null) {
    showToast('Formato de tiempo inválido. Usa mm:ss.ms');
    return;
  }

  const fields = {};

  if (eventType === 'portero') {
    for (const field of PORTERO_FIELDS) {
      const inputEl = document.getElementById('field-' + field.key);
      const value = inputEl.value;
      if (field.required && !value) {
        showToast('Falta el campo obligatorio: ' + field.label);
        inputEl.focus();
        return;
      }
      fields[field.key] = value;
    }
  } else {
    const accionKey = document.getElementById('field-accion').value;
    if (!accionKey || !ACTION_FIELD_SCHEMAS[accionKey]) {
      showToast('Selecciona una acción');
      return;
    }
    fields.accion = ACTION_LABEL_BY_KEY[accionKey];
    for (const field of ACTION_FIELD_SCHEMAS[accionKey]) {
      const inputEl = document.getElementById('field-' + field.key);
      const value = inputEl.value;
      if (field.required && !value) {
        showToast('Falta el campo obligatorio: ' + field.label);
        inputEl.focus();
        return;
      }
      fields[field.key] = value;
    }
  }

  if (editingEventId) {
    const existing = state.events.find((ev) => ev.id === editingEventId);
    existing.timestampSeconds = timestampSeconds;
    existing.fields = fields;
    showToast('Evento actualizado');
  } else {
    state.events.push({
      id: generateId(),
      eventType,
      timestampSeconds,
      fields
    });
    showToast('Evento guardado: ' + EVENT_TYPE_LABELS[eventType]);
  }

  persistState();
  renderEventsTable();
  closeEventForm();
});

/* ==========================================================================
   TABLA DE EVENTOS
   ========================================================================== */

function summarizeEvent(ev) {
  if (ev.eventType === 'portero') {
    return `${ev.fields.portero || '?'} (${ev.fields.equipo || '?'}) — ${ev.fields.reaccion || '?'}`;
  }

  const accionLabel = ev.fields.accion || '?';
  const who = ev.fields.jugador
    ? `${ev.fields.jugador} (${ev.fields.equipo || '?'})`
    : (ev.fields.equipo || '?');

  const trailing = [
    ev.fields.resultado, ev.fields.zona, ev.fields.sistema, ev.fields.sancion,
    ev.fields.tipo_falta, ev.fields.zona_cancha, ev.fields.causa, ev.fields.ola
  ].filter(Boolean).join(' / ');

  return `${accionLabel} — ${who}${trailing ? ' → ' + trailing : ''}`;
}

function renderEventsTable() {
  const sorted = [...state.events].sort((a, b) => a.timestampSeconds - b.timestampSeconds);
  eventsTableBody.innerHTML = '';

  eventsEmptyMsg.classList.toggle('hidden', sorted.length > 0);
  eventCountLabel.textContent = sorted.length;

  sorted.forEach((ev) => {
    const row = document.createElement('tr');
    row.dataset.id = ev.id;

    const timeCell = document.createElement('td');
    timeCell.textContent = formatTime(ev.timestampSeconds);
    row.appendChild(timeCell);

    const typeCell = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = 'event-type-badge ' + ev.eventType;
    badge.textContent = EVENT_TYPE_LABELS[ev.eventType];
    typeCell.appendChild(badge);
    row.appendChild(typeCell);

    const summaryCell = document.createElement('td');
    summaryCell.textContent = summarizeEvent(ev);
    row.appendChild(summaryCell);

    const actionsCell = document.createElement('td');
    actionsCell.className = 'row-actions';

    const editBtn = document.createElement('button');
    editBtn.className = 'btn-link';
    editBtn.type = 'button';
    editBtn.textContent = 'Editar';
    editBtn.addEventListener('click', (evt) => {
      evt.stopPropagation();
      openEventForm(ev.eventType, ev);
    });

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn-danger';
    deleteBtn.type = 'button';
    deleteBtn.textContent = 'Eliminar';
    deleteBtn.addEventListener('click', (evt) => {
      evt.stopPropagation();
      if (confirm('¿Eliminar este evento? Esta acción no se puede deshacer.')) {
        state.events = state.events.filter((e) => e.id !== ev.id);
        persistState();
        renderEventsTable();
        showToast('Evento eliminado');
      }
    });

    actionsCell.appendChild(editBtn);
    actionsCell.appendChild(deleteBtn);
    row.appendChild(actionsCell);

    row.addEventListener('click', () => {
      if (videoPlayer.src) {
        videoPlayer.currentTime = ev.timestampSeconds;
      }
    });

    eventsTableBody.appendChild(row);
  });
}

/* ==========================================================================
   METADATOS DE LA SESIÓN (equipo local, visitante, fecha)
   ========================================================================== */

btnSessionMeta.addEventListener('click', () => {
  metaHomeTeam.value = state.meta.homeTeam || '';
  metaAwayTeam.value = state.meta.awayTeam || '';
  metaMatchDate.value = state.meta.matchDate || '';
  modalSessionMeta.classList.remove('hidden');
  setTimeout(() => metaHomeTeam.focus(), 0);
});

btnCloseMeta.addEventListener('click', () => modalSessionMeta.classList.add('hidden'));

modalSessionMeta.addEventListener('click', (e) => {
  if (e.target === modalSessionMeta) modalSessionMeta.classList.add('hidden');
});

formSessionMeta.addEventListener('submit', (e) => {
  e.preventDefault();
  state.meta.homeTeam = metaHomeTeam.value.trim();
  state.meta.awayTeam = metaAwayTeam.value.trim();
  state.meta.matchDate = metaMatchDate.value;
  persistState();
  modalSessionMeta.classList.add('hidden');
  showToast('Datos del partido guardados');
});

/* ==========================================================================
   EXPORTACIÓN
   ========================================================================== */

function exportCsv() {
  const sorted = [...state.events].sort((a, b) => a.timestampSeconds - b.timestampSeconds);
  const lines = [CSV_COLUMNS.map(csvEscape).join(',')];

  sorted.forEach((ev) => {
    const row = CSV_COLUMNS.map((col) => {
      if (col === 'tipo_evento') return csvEscape(EVENT_TYPE_LABELS[ev.eventType]);
      if (col === 'marca_tiempo') return csvEscape(formatTime(ev.timestampSeconds));
      return csvEscape(ev.fields[col]);
    });
    lines.push(row.join(','));
  });

  const csvContent = '﻿' + lines.join('\r\n');
  downloadFile(buildExportBaseName() + '.csv', csvContent, 'text/csv;charset=utf-8');
  showToast('CSV exportado');
}

function exportJson() {
  const sorted = [...state.events].sort((a, b) => a.timestampSeconds - b.timestampSeconds);
  const grouped = {
    metadatos: {
      equipo_local: state.meta.homeTeam || '',
      equipo_visitante: state.meta.awayTeam || '',
      fecha: state.meta.matchDate || ''
    },
    ataque: [],
    defensa: [],
    porteros: []
  };

  sorted.forEach((ev) => {
    const groupKey = JSON_GROUP_KEYS[ev.eventType];
    grouped[groupKey].push(Object.assign(
      { marca_tiempo: formatTime(ev.timestampSeconds) },
      ev.fields
    ));
  });

  const jsonContent = JSON.stringify(grouped, null, 2);
  downloadFile(buildExportBaseName() + '.json', jsonContent, 'application/json;charset=utf-8');
  showToast('JSON exportado');
}

btnExportCsv.addEventListener('click', exportCsv);
btnExportJson.addEventListener('click', exportJson);

/* ==========================================================================
   PIZARRA TÁCTICA (WHITEBOARD)
   ========================================================================== */

function setBoardActiveToolButton(tool) {
  boardToolButtons.forEach((b) => b.classList.toggle('active', b.dataset.tool === tool));
}

function setBoardActiveColorSwatch(color) {
  boardColorSwatches.forEach((b) => b.classList.toggle('active', b.dataset.color.toLowerCase() === color.toLowerCase()));
}

function captureVideoFrameToBoard() {
  const width = videoPlayer.videoWidth || BOARD_DEFAULT_VIDEO_WIDTH;
  const height = videoPlayer.videoHeight || BOARD_DEFAULT_VIDEO_HEIGHT;
  boardCanvas.width = width;
  boardCanvas.height = height;
  boardBackgroundCanvas = document.createElement('canvas');
  boardBackgroundCanvas.width = width;
  boardBackgroundCanvas.height = height;
  boardBackgroundCanvas.getContext('2d').drawImage(videoPlayer, 0, 0, width, height);
}

function openWhiteboard() {
  if (!videoPlayer.src) { showToast('Carga un video primero'); return; }
  videoPlayer.pause();
  boardOpenTimestampSeconds = videoPlayer.currentTime || 0;
  captureVideoFrameToBoard();

  boardStrokes = [];
  boardCurrentStroke = null;
  boardActiveTool = 'lapiz';
  boardActiveColor = '#e5534b';
  boardActiveSize = Number(boardSizeRange.value) || 4;
  setBoardActiveToolButton('lapiz');
  setBoardActiveColorSwatch('#e5534b');
  boardColorPicker.value = '#e5534b';
  boardTimestampDisplay.textContent = formatTime(boardOpenTimestampSeconds);

  redrawBoardCanvas();
  renderBoardGallery();
  modalWhiteboard.classList.remove('hidden');
}

function closeWhiteboard() {
  modalWhiteboard.classList.add('hidden');
  boardStrokes = [];
  boardCurrentStroke = null;
  boardBackgroundCanvas = null;
}

btnOpenWhiteboard.addEventListener('click', openWhiteboard);
btnCancelWhiteboard.addEventListener('click', closeWhiteboard);

modalWhiteboard.addEventListener('click', (e) => {
  if (e.target === modalWhiteboard) closeWhiteboard();
});

boardToolButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    boardActiveTool = btn.dataset.tool;
    setBoardActiveToolButton(boardActiveTool);
  });
});

boardColorSwatches.forEach((btn) => {
  btn.addEventListener('click', () => {
    boardActiveColor = btn.dataset.color;
    boardColorPicker.value = btn.dataset.color;
    setBoardActiveColorSwatch(boardActiveColor);
  });
});

boardColorPicker.addEventListener('input', () => {
  boardActiveColor = boardColorPicker.value;
  setBoardActiveColorSwatch('');
});

boardSizeRange.addEventListener('input', () => {
  boardActiveSize = Number(boardSizeRange.value) || 4;
});

function getBoardPointFromEvent(e) {
  const rect = boardCanvas.getBoundingClientRect();
  const scaleX = boardCanvas.width / rect.width;
  const scaleY = boardCanvas.height / rect.height;
  return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
}

boardCanvas.addEventListener('pointerdown', (e) => {
  boardCanvas.setPointerCapture(e.pointerId);
  const p = getBoardPointFromEvent(e);
  boardCurrentStroke = boardActiveTool === 'lapiz'
    ? { tool: 'lapiz', color: boardActiveColor, size: boardActiveSize, points: [p] }
    : { tool: boardActiveTool, color: boardActiveColor, size: boardActiveSize, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
  boardStrokes.push(boardCurrentStroke);
  redrawBoardCanvas();
});

boardCanvas.addEventListener('pointermove', (e) => {
  if (!boardCurrentStroke) return;
  const p = getBoardPointFromEvent(e);
  if (boardCurrentStroke.tool === 'lapiz') {
    boardCurrentStroke.points.push(p);
  } else {
    boardCurrentStroke.x2 = p.x;
    boardCurrentStroke.y2 = p.y;
  }
  redrawBoardCanvas();
});

function endBoardStroke() {
  boardCurrentStroke = null;
}

boardCanvas.addEventListener('pointerup', endBoardStroke);
boardCanvas.addEventListener('pointerleave', endBoardStroke);
boardCanvas.addEventListener('pointercancel', endBoardStroke);

function redrawBoardCanvas() {
  const ctx = boardCanvas.getContext('2d');
  ctx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
  if (boardBackgroundCanvas) ctx.drawImage(boardBackgroundCanvas, 0, 0);
  boardStrokes.forEach((stroke) => drawBoardStroke(ctx, stroke));
}

function drawBoardStroke(ctx, stroke) {
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = stroke.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.tool === 'lapiz') {
    if (stroke.points.length < 2) {
      ctx.beginPath();
      ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.size / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    ctx.stroke();
  } else if (stroke.tool === 'circulo') {
    const radius = Math.hypot(stroke.x2 - stroke.x1, stroke.y2 - stroke.y1);
    ctx.beginPath();
    ctx.arc(stroke.x1, stroke.y1, radius, 0, Math.PI * 2);
    ctx.stroke();
  } else if (stroke.tool === 'flecha') {
    drawBoardArrow(ctx, stroke);
  }
}

function drawBoardArrow(ctx, stroke) {
  const { x1, y1, x2, y2, size } = stroke;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  const angle = Math.atan2(y2 - y1, x2 - x1);
  const headLength = Math.max(12, size * 3);
  const headAngle = Math.PI / 7;

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLength * Math.cos(angle - headAngle), y2 - headLength * Math.sin(angle - headAngle));
  ctx.lineTo(x2 - headLength * Math.cos(angle + headAngle), y2 - headLength * Math.sin(angle + headAngle));
  ctx.closePath();
  ctx.fill();
}

btnBoardUndo.addEventListener('click', () => {
  boardStrokes.pop();
  redrawBoardCanvas();
});

btnBoardClear.addEventListener('click', () => {
  if (boardStrokes.length === 0) return;
  if (confirm('¿Borrar todos los trazos de esta pizarra?')) {
    boardStrokes = [];
    redrawBoardCanvas();
  }
});

function buildBoardStampText() {
  const home = state.meta.homeTeam || 'Local';
  const away = state.meta.awayTeam || 'Visitante';
  const date = state.meta.matchDate || new Date().toISOString().slice(0, 10);
  const time = formatTime(boardOpenTimestampSeconds);
  return `${home} vs ${away} — ${date} — ${time}`;
}

function drawBoardStamp(ctx) {
  const text = buildBoardStampText();
  const fontSize = Math.max(16, Math.round(boardCanvas.width / 50));
  ctx.save();
  ctx.font = `bold ${fontSize}px ${getComputedStyle(document.body).fontFamily}`;
  const paddingX = 12;
  const paddingY = 8;
  const boxWidth = ctx.measureText(text).width + paddingX * 2;
  const boxHeight = fontSize + paddingY * 2;
  const x = 12;
  const y = boardCanvas.height - boxHeight - 12;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillRect(x, y, boxWidth, boxHeight);
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'top';
  ctx.fillText(text, x + paddingX, y + paddingY);
  ctx.restore();
}

function saveWhiteboard() {
  if (boardStrokes.length === 0) {
    showToast('Dibuja algo antes de guardar');
    return;
  }

  redrawBoardCanvas();
  drawBoardStamp(boardCanvas.getContext('2d'));

  boardCanvas.toBlob((blob) => {
    if (!blob) {
      showToast('No se pudo generar la imagen');
      redrawBoardCanvas();
      return;
    }

    boardSaveCounter += 1;
    const counter = String(boardSaveCounter).padStart(2, '0');
    const timeSlug = sanitizeFileNamePart(formatTime(boardOpenTimestampSeconds));
    const filename = `${buildExportBaseName()}_pizarra_${timeSlug}_${counter}.png`;

    downloadFile(filename, blob, 'image/png');

    const reader = new FileReader();
    reader.onload = () => {
      state.whiteboardDrawings.push({
        id: generateId(),
        timestampSeconds: boardOpenTimestampSeconds,
        filename,
        dataUrl: reader.result
      });
      renderBoardGallery();
    };
    reader.readAsDataURL(blob);

    showToast('Pizarra guardada: ' + filename);
    redrawBoardCanvas();
  }, 'image/png');
}

btnSaveWhiteboard.addEventListener('click', saveWhiteboard);

function renderBoardGallery() {
  boardGalleryGrid.innerHTML = '';
  const items = state.whiteboardDrawings;
  boardGalleryEmptyMsg.classList.toggle('hidden', items.length > 0);

  items.forEach((item) => {
    const cell = document.createElement('div');
    cell.className = 'board-gallery-item';

    const img = document.createElement('img');
    img.src = item.dataUrl;
    img.alt = item.filename;
    cell.appendChild(img);

    const timeLabel = document.createElement('span');
    timeLabel.className = 'board-gallery-time';
    timeLabel.textContent = formatTime(item.timestampSeconds);
    cell.appendChild(timeLabel);

    cell.addEventListener('click', () => {
      if (videoPlayer.src) videoPlayer.currentTime = item.timestampSeconds;
      closeWhiteboard();
      showToast('Video posicionado en ' + formatTime(item.timestampSeconds));
    });

    boardGalleryGrid.appendChild(cell);
  });
}

/* ==========================================================================
   ATAJOS DE TECLADO GLOBALES
   ========================================================================== */

document.addEventListener('keydown', (e) => {
  const modalOpen = !modalEvent.classList.contains('hidden') ||
                     !modalSessionMeta.classList.contains('hidden') ||
                     !modalWhiteboard.classList.contains('hidden');

  if (modalOpen) {
    if (e.key === 'Escape') {
      closeEventForm();
      modalSessionMeta.classList.add('hidden');
      closeWhiteboard();
      // Un campo enfocado dentro del modal recién oculto puede conservar el
      // foco lógico (aunque ya no sea visible), lo que haría que el próximo
      // atajo de teclado se interprete erróneamente como "escribiendo en un
      // campo" (ver isTypingInField). Quitar el foco explícitamente lo evita.
      if (document.activeElement && document.activeElement !== document.body) {
        document.activeElement.blur();
      }
    }
    return;
  }

  if (isTypingInField()) return;

  if (e.key === ' ') {
    e.preventDefault();
    togglePlayPause();
    return;
  }

  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    stepFrame(-1);
    return;
  }

  if (e.key === 'ArrowRight') {
    e.preventDefault();
    stepFrame(1);
    return;
  }

  const lowerKey = e.key.toLowerCase();
  if (lowerKey === 'p') {
    e.preventDefault();
    openWhiteboard();
    return;
  }
  if (SHORTCUTS[lowerKey]) {
    e.preventDefault();
    openEventForm(SHORTCUTS[lowerKey]);
  }
});

/* ==========================================================================
   PROTECCIÓN CONTRA PÉRDIDA DE DATOS
   ========================================================================== */

window.addEventListener('beforeunload', (e) => {
  if (state.events.length === 0) return;
  e.preventDefault();
  e.returnValue = '';
});

// Guardado automático periódico como respaldo adicional a persistState().
setInterval(persistState, 15000);

/* ==========================================================================
   INICIALIZACIÓN
   ========================================================================== */

function init() {
  restoreState();
  renderEventsTable();
  if (state.events.length > 0) {
    showToast('Sesión anterior restaurada (' + state.events.length + ' eventos)');
  }
}

init();
