'use strict';

/* ==========================================================================
   CONSTANTES
   ========================================================================== */

// Atajos de teclado para abrir el formulario de cada categoría de evento.
// 'a' no está aquí: abre el panel de ataque (cadena de balón), no un formulario.
const SHORTCUTS = {
  o: 'ataque',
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

const STORAGE_KEY = 'hb_tagging_session_v3';
// Versiones anteriores: sus eventos siguen siendo válidos (sin posición) y se migran al restaurar.
const LEGACY_STORAGE_KEYS = ['hb_tagging_session_v2'];

// Cancha para capturar la posición del balón (modelo xT). Metros, con el origen
// (0, 0) en el CENTRO de la cancha: x de -20 (portería izquierda) a +20 (portería
// derecha), y de -10 (abajo) a +10 (arriba). El equipo puede atacar cualquiera de
// las dos porterías (`direccion_ataque`); el análisis refleja las posiciones
// para tratar todos los ataques como si fueran hacia la derecha.
const COURT_LENGTH_M = 40;
const COURT_WIDTH_M = 20;
const COURT_HALF_LENGTH_M = COURT_LENGTH_M / 2;
const COURT_HALF_WIDTH_M = COURT_WIDTH_M / 2;
const COURT_GOAL_HALF_WIDTH_M = 1.5;   // portería de 3 m
const COURT_SCALE_PX = 20;   // píxeles de canvas por metro
const COURT_MARGIN_PX = 20;
// Versión del sistema de coordenadas guardado: 1 = origen en la esquina (x 0-40,
// y 0-20), 2 = origen en el centro. Las sesiones guardadas con 1 se convierten al restaurar.
const COORD_SYSTEM = 2;
const DIRECCION_OPTIONS = ['derecha', 'izquierda'];
const COURT_COLOR_LINE = '#9aa4b2';
const COURT_COLOR_PREVIOUS = '#3d7bff';
const COURT_COLOR_CURRENT = '#ff8a3d';
const COURT_ZONE_FILL = 'rgba(154, 164, 178, 0.10)';
const COURT_ZONE_FILL_ATTACKED = 'rgba(255, 138, 61, 0.22)';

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

const SUPERIORIDAD_OPTIONS = ['igualdad', 'superioridad', 'inferioridad', 'portero jugador'];

// Resultado de un lanzamiento. 'bloqueado' = la defensa bloquea el lanzamiento.
// 'gol anulado' = entra, pero el gol no cuenta; el motivo se elige aparte.
const RESULTADO_LANZAMIENTO_OPTIONS = ['gol', 'fallo', 'bloqueado', 'gol anulado'];
const MOTIVO_ANULACION_OPTIONS = ['falta ofensiva', 'falta defensiva', 'pisa el área (Kreis)'];

// Consecuencia de una falta defensiva.
const SANCION_DEFENSIVA_OPTIONS = ['tiro libre', 'exclusión de 2 min', 'tarjeta amarilla', 'tarjeta roja'];

// Acciones de ataque que registran la posición del balón (x, y) dentro de una
// posesión (id_posesion, orden). Un pase con posición forma la "cadena de balón":
// cada clic es la posición del balón en un cambio de portador.
const POSITION_ACTIONS = new Set([
  'pase', 'situacion_1x1_ofensiva', 'lanzamiento_6m', 'lanzamiento_9m', 'perdida_balon_ataque',
  'falta_reglamento_ofensiva'
]);

// Acciones que cierran la posesión actual. Tras guardarlas se abre una posesión nueva.
const POSSESSION_END_ACTIONS = new Set([
  'lanzamiento_6m', 'lanzamiento_9m', 'lanzamiento_7m', 'perdida_balon_ataque', 'falta_reglamento_ofensiva'
]);

// Campos de posición y posesión. En 'pase' son obligatorios; en el resto son
// opcionales para no frenar el etiquetado (sin x, y el evento no entra en xT).
function positionFields(required) {
  return [
    { key: 'id_posesion', label: 'Posesión nº', kind: 'number', min: 1, step: 1, required },
    { key: 'orden', label: 'Orden en la posesión', kind: 'number', min: 1, step: 1, required },
    { key: 'superioridad', label: 'Superioridad numérica', kind: 'select', options: SUPERIORIDAD_OPTIONS, required: false, allowEmpty: true },
    { key: 'direccion_ataque', label: 'Portería atacada', kind: 'select', options: DIRECCION_OPTIONS, required },
    { key: 'x', label: 'x (m, -20 a 20)', kind: 'number', min: -COURT_HALF_LENGTH_M, max: COURT_HALF_LENGTH_M, step: 0.1, required },
    { key: 'y', label: 'y (m, -10 a 10)', kind: 'number', min: -COURT_HALF_WIDTH_M, max: COURT_HALF_WIDTH_M, step: 0.1, required }
  ];
}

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
    { key: 'perdida_balon_ataque', label: 'Pérdida de balón al ataque' },
    { key: 'pase', label: 'Pase' }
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
    { key: 'sancion', label: 'Consecuencia de la falta', kind: 'select', required: true,
      options: SANCION_DEFENSIVA_OPTIONS }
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
  pase: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Jugador con balón', kind: 'text', required: false, placeholder: 'opcional' },
    ...positionFields(true)
  ],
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
    { key: 'resultado', label: 'Resultado', kind: 'select', options: ['gana', 'pierde'], required: true },
    ...positionFields(false)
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
    { key: 'resultado', label: 'Resultado', kind: 'select', options: RESULTADO_LANZAMIENTO_OPTIONS, required: true },
    // allowEmpty: sin valor por defecto, para que el motivo sea una elección consciente.
    { key: 'motivo_anulacion', label: 'El gol no cuenta por', kind: 'select', options: MOTIVO_ANULACION_OPTIONS,
      required: true, allowEmpty: true, showIf: { key: 'resultado', value: 'gol anulado' } },
    ...positionFields(false)
  ],
  lanzamiento_9m: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Lanzador', kind: 'text', required: true, placeholder: 'Nombre o número' },
    { key: 'zona', label: 'Zona', kind: 'select', options: ZONA_TIRO_OPTIONS, required: true },
    { key: 'resultado', label: 'Resultado', kind: 'select', options: RESULTADO_LANZAMIENTO_OPTIONS, required: true },
    // allowEmpty: sin valor por defecto, para que el motivo sea una elección consciente.
    { key: 'motivo_anulacion', label: 'El gol no cuenta por', kind: 'select', options: MOTIVO_ANULACION_OPTIONS,
      required: true, allowEmpty: true, showIf: { key: 'resultado', value: 'gol anulado' } },
    ...positionFields(false)
  ],
  lanzamiento_7m: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Lanzador', kind: 'text', required: true, placeholder: 'Nombre o número' },
    { key: 'resultado', label: 'Resultado', kind: 'select', options: ['gol', 'fallo'], required: true }
  ],
  falta_reglamento_ofensiva: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Jugador', kind: 'text', required: true, placeholder: 'Nombre o número' },
    { key: 'tipo_falta', label: 'Tipo de falta', kind: 'select', options: ['doble bote', 'pasos'], required: true },
    ...positionFields(false)
  ],
  perdida_balon_ataque: [
    { key: 'equipo', label: 'Equipo', kind: 'select', options: EQUIPO_OPTIONS, required: true },
    { key: 'jugador', label: 'Jugador', kind: 'text', required: false, placeholder: 'opcional' },
    { key: 'zona_cancha', label: 'Zona de cancha', kind: 'select', options: ['cancha propia', 'cancha contraria'], required: true },
    { key: 'causa', label: 'Causa', kind: 'select', options: ['mal pase', 'mala toma de decisión'], required: true },
    ...positionFields(false)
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
  'portero', 'zona_lanzamiento_relacionada', 'reaccion',
  'id_posesion', 'orden', 'x', 'y', 'superioridad', 'motivo_anulacion', 'direccion_ataque'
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
  possessionId: 1,   // posesión abierta: los pases y lanzamientos nuevos se asignan a ella
  // Ataque en curso (panel de ataque): puntos {x, y, t, jugador} hasta el cierre.
  attack: { open: false, equipo: 'local', superioridad: '', direccion: 'derecha', points: [] },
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

const eventButtons = document.querySelectorAll('.btn-event[data-event-type]');
const btnAttackPanel = document.getElementById('btn-attack-panel');
const eventsTableBody = document.getElementById('events-table-body');
const eventsEmptyMsg = document.getElementById('events-empty-msg');
const eventCountLabel = document.getElementById('event-count');

const btnExportCsv = document.getElementById('btn-export-csv');
const btnExportJson = document.getElementById('btn-export-json');

const modalEvent = document.getElementById('modal-event');
const modalEventTitle = document.getElementById('modal-event-title');
const modalEventBox = modalEvent.querySelector('.modal-box');
const formEvent = document.getElementById('form-event');
const eventIdField = document.getElementById('event-id');
const eventTypeField = document.getElementById('event-type');
const eventTimestampField = document.getElementById('event-timestamp');
const eventDynamicFields = document.getElementById('event-dynamic-fields');
const btnCancelEvent = document.getElementById('btn-cancel-event');
const attackPanel = document.getElementById('attack-panel');
const attackPossessionLabel = document.getElementById('attack-possession');
const attackTeam = document.getElementById('attack-team');
const attackSuperioridad = document.getElementById('attack-superioridad');
const attackDireccion = document.getElementById('attack-direccion');
const attackCanvas = document.getElementById('attack-court-canvas');
const attackPlayerInput = document.getElementById('attack-player');
const attackPointsList = document.getElementById('attack-points-list');
const attackTerminalSelect = document.getElementById('attack-terminal');
const attackTerminalFields = document.getElementById('attack-terminal-fields');
const btnAttackUndo = document.getElementById('btn-attack-undo');
const btnAttackSave = document.getElementById('btn-attack-save');
const btnAttackDiscard = document.getElementById('btn-attack-discard');
const btnAttackClose = document.getElementById('btn-attack-close');
const btnNewPossession = document.getElementById('btn-new-possession');
const possessionLabel = document.getElementById('possession-label');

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
      meta: state.meta,
      possessionId: state.possessionId,
      attack: state.attack,
      coordSystem: COORD_SYSTEM
    }));
  } catch (err) {
    console.warn('No se pudo guardar la sesión en el almacenamiento local:', err);
  }
}

// Convierte las posiciones guardadas con el origen en la esquina (x 0-40, y 0-20)
// al origen en el centro. Esas posiciones estaban normalizadas hacia la derecha.
function migrateCornerToCenter() {
  const shift = (v, half) => Math.round((Number(v) - half) * 10) / 10;
  state.events.forEach((ev) => {
    const f = ev.fields;
    if (f.x === undefined || f.x === '' || f.y === undefined || f.y === '') return;
    f.x = shift(f.x, COURT_HALF_LENGTH_M);
    f.y = shift(f.y, COURT_HALF_WIDTH_M);
    if (!f.direccion_ataque) f.direccion_ataque = 'derecha';
  });
  state.attack.points.forEach((pt) => {
    pt.x = shift(pt.x, COURT_HALF_LENGTH_M);
    pt.y = shift(pt.y, COURT_HALF_WIDTH_M);
  });
}

function restoreState() {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    for (let i = 0; !raw && i < LEGACY_STORAGE_KEYS.length; i++) {
      raw = localStorage.getItem(LEGACY_STORAGE_KEYS[i]);
    }
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.events)) state.events = parsed.events;
    if (parsed.meta) state.meta = Object.assign(state.meta, parsed.meta);
    if (Number.isInteger(parsed.possessionId) && parsed.possessionId > 0) {
      state.possessionId = parsed.possessionId;
    }
    if (parsed.attack && Array.isArray(parsed.attack.points)) {
      state.attack = Object.assign(state.attack, parsed.attack);
    }
    if (parsed.coordSystem !== COORD_SYSTEM) migrateCornerToCenter();
  } catch (err) {
    console.warn('No se pudo restaurar la sesión guardada:', err);
  }
}

/* ==========================================================================
   POSESIONES (cadena de balón para xT)
   ========================================================================== */

function getPossessionEvents(possessionId, excludeEventId) {
  return state.events
    .filter((ev) => ev.id !== excludeEventId && Number(ev.fields.id_posesion) === possessionId)
    .sort((a, b) => Number(a.fields.orden) - Number(b.fields.orden));
}

function nextPossessionOrder(possessionId) {
  const orders = getPossessionEvents(possessionId).map((ev) => Number(ev.fields.orden) || 0);
  return orders.length ? Math.max(...orders) + 1 : 1;
}

function nextFreePossessionId() {
  const ids = state.events.map((ev) => Number(ev.fields.id_posesion) || 0);
  return Math.max(state.possessionId, ...ids) + 1;
}

function renderPossessionLabel() {
  possessionLabel.textContent = 'Posesión ' + state.possessionId +
    ' (' + getPossessionEvents(state.possessionId).length + ' eventos)';
}

// Valores por defecto de un evento nuevo: posesión abierta, siguiente orden y
// el equipo del último evento de esa posesión.
function newEventDefaults() {
  const inPossession = getPossessionEvents(state.possessionId);
  const last = inPossession[inPossession.length - 1];
  return {
    id_posesion: state.possessionId,
    orden: nextPossessionOrder(state.possessionId),
    equipo: last ? last.fields.equipo : undefined,
    direccion_ataque: (last && last.fields.direccion_ataque) || state.attack.direccion
  };
}

function startNewPossession() {
  if (getPossessionEvents(state.possessionId).length === 0) {
    showToast('La posesión ' + state.possessionId + ' aún no tiene eventos');
    return;
  }
  state.possessionId = nextFreePossessionId();
  persistState();
  renderPossessionLabel();
  showToast('Nueva posesión: ' + state.possessionId);
}

// Tras guardar un evento nuevo: si cierra la posesión, se abre otra; si no, la
// posesión del evento pasa a ser la abierta.
function advancePossession(accionKey, fields) {
  const endsPossession = POSSESSION_END_ACTIONS.has(accionKey) ||
    (accionKey === 'situacion_1x1_ofensiva' && fields.resultado === 'pierde');
  const savedId = Number(fields.id_posesion);
  if (Number.isInteger(savedId) && savedId > 0) state.possessionId = savedId;
  if (endsPossession && getPossessionEvents(state.possessionId).length > 0) {
    state.possessionId = nextFreePossessionId();
  }
  renderPossessionLabel();
}

btnNewPossession.addEventListener('click', startNewPossession);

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
function createFieldWrapper(field, existingValue, idPrefix = 'field-') {
  const wrapper = document.createElement('div');
  wrapper.className = 'form-field';

  const label = document.createElement('label');
  label.setAttribute('for', idPrefix + field.key);
  label.textContent = field.label + (field.required ? ' *' : '');
  wrapper.appendChild(label);

  let input;
  if (field.kind === 'select') {
    input = document.createElement('select');
    input.id = idPrefix + field.key;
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
    input.id = idPrefix + field.key;
    input.name = field.key;
    if (field.placeholder) input.placeholder = field.placeholder;
    if (field.kind === 'number') {
      ['min', 'max', 'step'].forEach((attr) => {
        if (field[attr] !== undefined) input[attr] = field[attr];
      });
    }
  }
  if (field.required) input.required = true;

  if (existingValue !== undefined && existingValue !== null) {
    input.value = existingValue;
  }

  wrapper.appendChild(input);
  return wrapper;
}

// Dibuja los campos de un esquema dentro de `container`. Un campo con
// `showIf: { key, value }` solo se muestra (y solo es obligatorio) cuando el
// campo `key` tiene ese valor. `excludeKeys` omite campos que el llamador rellena.
function renderSchemaFields(container, schema, values, idPrefix = 'field-', excludeKeys = null) {
  const fields = schema.filter((f) => !(excludeKeys && excludeKeys.has(f.key)));
  fields.forEach((field) => {
    container.appendChild(createFieldWrapper(field, values && values[field.key], idPrefix));
  });

  const updateConditional = () => {
    fields.filter((f) => f.showIf).forEach((field) => {
      const trigger = container.querySelector('#' + idPrefix + field.showIf.key);
      const input = container.querySelector('#' + idPrefix + field.key);
      const visible = !!trigger && trigger.value === field.showIf.value;
      input.closest('.form-field').classList.toggle('hidden', !visible);
      input.required = visible && !!field.required;
    });
  };
  fields.filter((f) => f.showIf).forEach((field) => {
    const trigger = container.querySelector('#' + idPrefix + field.showIf.key);
    if (trigger) trigger.addEventListener('change', updateConditional);
  });
  updateConditional();
}

// Lee los campos de un esquema. Devuelve { fields } o { error, input } si falta
// un campo obligatorio. Los campos condicionales ocultos no se guardan.
function readSchemaFields(container, schema, idPrefix = 'field-', excludeKeys = null) {
  const fields = {};
  for (const field of schema) {
    if (excludeKeys && excludeKeys.has(field.key)) continue;
    const input = container.querySelector('#' + idPrefix + field.key);
    if (input.closest('.form-field').classList.contains('hidden')) continue;
    const value = input.value;
    if (field.required && !value) return { error: field, input };
    fields[field.key] = field.kind === 'number' && value !== '' ? Number(value) : value;
  }
  return { fields };
}

function renderPorteroFields(existingFields) {
  eventDynamicFields.innerHTML = '';
  modalEventBox.classList.remove('with-court');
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
  // Evento nuevo (sin campos previos): se propone posesión, orden y equipo.
  const values = existingFields || newEventDefaults();
  renderSchemaFields(container, schema, values);
  modalEventBox.classList.toggle('with-court', POSITION_ACTIONS.has(accionKey));
  if (POSITION_ACTIONS.has(accionKey)) attachCourtPicker(container, !existingFields);
}

/* ==========================================================================
   CANCHA PARA CAPTURAR LA POSICIÓN DEL BALÓN
   ========================================================================== */

function courtToCanvas(x, y) {
  return {
    px: COURT_MARGIN_PX + (x + COURT_HALF_LENGTH_M) * COURT_SCALE_PX,
    py: COURT_MARGIN_PX + (COURT_HALF_WIDTH_M - y) * COURT_SCALE_PX
  };
}

// Convierte un clic sobre el canvas a metros de cancha (recortado a los bordes).
function canvasEventToCourt(canvas, e) {
  const p = getCanvasPoint(canvas, e);
  const x = (p.x - COURT_MARGIN_PX) / COURT_SCALE_PX - COURT_HALF_LENGTH_M;
  const y = COURT_HALF_WIDTH_M - (p.y - COURT_MARGIN_PX) / COURT_SCALE_PX;
  const clamp = (v, limit) => Math.round(Math.min(limit, Math.max(-limit, v)) * 10) / 10 + 0;  // + 0 evita -0
  return { x: clamp(x, COURT_HALF_LENGTH_M), y: clamp(y, COURT_HALF_WIDTH_M) };
}

// Torzone (portería + área de 6 m + línea de 9 m + marca de 7 m) de la portería
// derecha (x = +20). La izquierda se dibuja con el contexto reflejado.
function drawGoalZone(ctx, attacked) {
  const goalTop = courtToCanvas(COURT_HALF_LENGTH_M, COURT_GOAL_HALF_WIDTH_M);
  const goalBottom = courtToCanvas(COURT_HALF_LENGTH_M, -COURT_GOAL_HALF_WIDTH_M);
  const r6 = 6 * COURT_SCALE_PX;
  const r9 = 9 * COURT_SCALE_PX;

  // Área de portería (6 m): relleno y línea continua.
  ctx.beginPath();
  ctx.moveTo(goalTop.px, goalTop.py - r6);
  ctx.arc(goalTop.px, goalTop.py, r6, 1.5 * Math.PI, Math.PI, true);
  ctx.lineTo(goalBottom.px - r6, goalBottom.py);
  ctx.arc(goalBottom.px, goalBottom.py, r6, Math.PI, 0.5 * Math.PI, true);
  ctx.closePath();
  ctx.fillStyle = attacked ? COURT_ZONE_FILL_ATTACKED : COURT_ZONE_FILL;
  ctx.fill();
  ctx.setLineDash([]);
  ctx.stroke();

  // Línea de 9 m (discontinua), recortada a la cancha.
  ctx.save();
  ctx.beginPath();
  ctx.rect(COURT_MARGIN_PX, COURT_MARGIN_PX, COURT_LENGTH_M * COURT_SCALE_PX, COURT_WIDTH_M * COURT_SCALE_PX);
  ctx.clip();
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(goalTop.px, goalTop.py, r9, 1.5 * Math.PI, Math.PI, true);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(goalBottom.px, goalBottom.py, r9, Math.PI, 0.5 * Math.PI, true);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(goalTop.px - r9, goalTop.py);
  ctx.lineTo(goalBottom.px - r9, goalBottom.py);
  ctx.stroke();
  ctx.restore();

  // Portería (3 m, fuera de la cancha) y marca de 7 m.
  ctx.setLineDash([]);
  ctx.strokeRect(goalTop.px, goalTop.py, 0.8 * COURT_SCALE_PX, goalBottom.py - goalTop.py);
  const seven = courtToCanvas(COURT_HALF_LENGTH_M - 7, 0);
  ctx.beginPath();
  ctx.moveTo(seven.px, seven.py - COURT_SCALE_PX / 2);
  ctx.lineTo(seven.px, seven.py + COURT_SCALE_PX / 2);
  ctx.stroke();
}

// Cancha completa con las dos zonas de portería y el origen (0, 0) en el centro.
// `attackedSide` ('derecha' | 'izquierda') resalta la portería que ataca el equipo.
function drawCourtLines(ctx, attackedSide) {
  const left = COURT_MARGIN_PX;
  const top = COURT_MARGIN_PX;
  const width = COURT_LENGTH_M * COURT_SCALE_PX;
  const height = COURT_WIDTH_M * COURT_SCALE_PX;
  ctx.strokeStyle = COURT_COLOR_LINE;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([]);
  ctx.strokeRect(left, top, width, height);

  const center = courtToCanvas(0, 0);
  ctx.beginPath();
  ctx.moveTo(center.px, top);
  ctx.lineTo(center.px, top + height);
  ctx.stroke();

  drawGoalZone(ctx, attackedSide === 'derecha');
  ctx.save();
  ctx.translate(center.px, 0);   // reflejo horizontal respecto al centro
  ctx.scale(-1, 1);
  ctx.translate(-center.px, 0);
  drawGoalZone(ctx, attackedSide === 'izquierda');
  ctx.restore();

  // Origen (0, 0).
  ctx.beginPath();
  ctx.moveTo(center.px - 6, center.py);
  ctx.lineTo(center.px + 6, center.py);
  ctx.moveTo(center.px, center.py - 6);
  ctx.lineTo(center.px, center.py + 6);
  ctx.stroke();
  ctx.fillStyle = COURT_COLOR_LINE;
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('0, 0', center.px + 5, center.py + 5);
}

// Flecha entre dos posiciones de la cadena de balón (reutiliza la flecha de la pizarra).
function drawCourtArrow(ctx, from, to, color) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([]);
  drawBoardArrow(ctx, { x1: from.px, y1: from.py, x2: to.px, y2: to.py, size: 2 });
}

function drawCourtMarker(ctx, point, color, label) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(point.px, point.py, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14171c';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, point.px, point.py + 0.5);
}

// Junta varios campos en una sola fila para acortar el formulario.
function groupFieldsInRow(container, keys) {
  const wrappers = keys.map((key) => container.querySelector('#field-' + key).closest('.form-field'));
  const row = document.createElement('div');
  row.className = 'form-field-row';
  container.insertBefore(row, wrappers[0]);
  wrappers.forEach((w) => row.appendChild(w));
}

// Inserta la cancha antes del campo x. Al hacer clic se rellenan x, y; la
// cadena de balón de la posesión elegida se dibuja como referencia.
function attachCourtPicker(container, isNewEvent) {
  const xInput = container.querySelector('#field-x');
  const yInput = container.querySelector('#field-y');
  const possessionInput = container.querySelector('#field-id_posesion');
  const orderInput = container.querySelector('#field-orden');
  const directionInput = container.querySelector('#field-direccion_ataque');

  const wrapper = document.createElement('div');
  wrapper.className = 'form-field';
  const hint = document.createElement('label');
  hint.textContent = 'Posición del balón: clic en la cancha (origen 0, 0 en el centro; se resalta la portería atacada)';
  const canvas = document.createElement('canvas');
  canvas.className = 'court-canvas';
  canvas.width = COURT_LENGTH_M * COURT_SCALE_PX + 2 * COURT_MARGIN_PX;
  canvas.height = COURT_WIDTH_M * COURT_SCALE_PX + 2 * COURT_MARGIN_PX;
  wrapper.appendChild(hint);
  wrapper.appendChild(canvas);
  container.insertBefore(wrapper, xInput.closest('.form-field'));
  groupFieldsInRow(container, ['id_posesion', 'orden']);
  groupFieldsInRow(container, ['superioridad', 'direccion_ataque']);
  groupFieldsInRow(container, ['x', 'y']);

  function redraw() {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawCourtLines(ctx, directionInput.value);

    const previous = getPossessionEvents(Number(possessionInput.value), editingEventId)
      .filter((ev) => ev.fields.x !== undefined && ev.fields.x !== '' && ev.fields.y !== undefined && ev.fields.y !== '');
    const points = previous.map((ev) => courtToCanvas(Number(ev.fields.x), Number(ev.fields.y)));
    for (let i = 1; i < points.length; i++) {
      drawCourtArrow(ctx, points[i - 1], points[i], COURT_COLOR_PREVIOUS);
    }
    points.forEach((point, i) => drawCourtMarker(ctx, point, COURT_COLOR_PREVIOUS, String(previous[i].fields.orden)));

    if (xInput.value !== '' && yInput.value !== '') {
      const current = courtToCanvas(Number(xInput.value), Number(yInput.value));
      if (points.length > 0) drawCourtArrow(ctx, points[points.length - 1], current, COURT_COLOR_CURRENT);
      drawCourtMarker(ctx, current, COURT_COLOR_CURRENT, orderInput.value || '');
    }
  }

  canvas.addEventListener('click', (e) => {
    const point = canvasEventToCourt(canvas, e);
    xInput.value = point.x;
    yInput.value = point.y;
    redraw();
    xInput.focus();  // Enter guarda el evento sin volver a usar el ratón
  });

  [xInput, yInput, orderInput].forEach((input) => input.addEventListener('input', redraw));
  directionInput.addEventListener('change', redraw);
  possessionInput.addEventListener('input', () => {
    if (isNewEvent) orderInput.value = nextPossessionOrder(Number(possessionInput.value));
    redraw();
  });

  redraw();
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
  modalEventBox.classList.remove('with-court');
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
  let accionKey = null;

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
    accionKey = document.getElementById('field-accion').value;
    if (!accionKey || !ACTION_FIELD_SCHEMAS[accionKey]) {
      showToast('Selecciona una acción');
      return;
    }
    fields.accion = ACTION_LABEL_BY_KEY[accionKey];
    const read = readSchemaFields(document, ACTION_FIELD_SCHEMAS[accionKey]);
    if (read.error) {
      showToast('Falta el campo obligatorio: ' + read.error.label);
      read.input.focus();
      return;
    }
    Object.assign(fields, read.fields);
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
    if (accionKey) advancePossession(accionKey, fields);
  }

  persistState();
  renderEventsTable();
  renderPossessionLabel();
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
    ev.fields.resultado, ev.fields.motivo_anulacion, ev.fields.zona, ev.fields.sistema, ev.fields.sancion,
    ev.fields.tipo_falta, ev.fields.zona_cancha, ev.fields.causa, ev.fields.ola
  ].filter(Boolean).join(' / ');

  // Posesión y posición del balón (si el evento las tiene): "P3.2 (12.5, 8.0)"
  const hasPosition = ev.fields.x !== undefined && ev.fields.x !== '' && ev.fields.y !== undefined && ev.fields.y !== '';
  const chain = ev.fields.id_posesion
    ? ` [P${ev.fields.id_posesion}.${ev.fields.orden || '?'}${hasPosition ? ` (${ev.fields.x}, ${ev.fields.y})` : ''}]`
    : '';

  return `${accionLabel} — ${who}${trailing ? ' → ' + trailing : ''}${chain}`;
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
        renderPossessionLabel();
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
      fecha: state.meta.matchDate || '',
      sistema_coordenadas: 'centro'   // origen (0, 0) en el centro; x -20..20, y -10..10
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

// Posición del puntero en coordenadas del canvas (compensa el escalado por CSS).
function getCanvasPoint(canvas, e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
}

function getBoardPointFromEvent(e) {
  return getCanvasPoint(boardCanvas, e);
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
   PANEL DE ATAQUE: CADENA DE BALÓN
   ========================================================================== */

// Un ataque se etiqueta punto a punto (un clic por cambio de portador) y se
// guarda de una vez al cerrarlo: los puntos previos son pases y el último punto
// es la posición del cierre (lanzamiento, pérdida o falta ofensiva).
const ATTACK_TERMINAL_KEYS = [
  'lanzamiento_9m', 'lanzamiento_6m', 'perdida_balon_ataque', 'falta_reglamento_ofensiva'
];
// Campos del cierre que el panel rellena solo: equipo, posesión y posición
// vienen del panel; la zona de cancha de una pérdida se deduce de x.
const ATTACK_AUTO_FIELDS = new Set([
  'equipo', 'id_posesion', 'orden', 'superioridad', 'direccion_ataque', 'x', 'y', 'zona_cancha'
]);
const ATTACK_FIELD_PREFIX = 'attack-field-';

function fillSelect(select, options, withEmpty) {
  select.innerHTML = '';
  if (withEmpty) select.appendChild(new Option('— sin especificar —', ''));
  options.forEach((opt) => select.appendChild(new Option(opt, opt)));
}

function renderAttackTerminalFields() {
  attackTerminalFields.innerHTML = '';
  renderSchemaFields(attackTerminalFields, ACTION_FIELD_SCHEMAS[attackTerminalSelect.value], null,
    ATTACK_FIELD_PREFIX, ATTACK_AUTO_FIELDS);
}

function redrawAttackCanvas() {
  const ctx = attackCanvas.getContext('2d');
  ctx.clearRect(0, 0, attackCanvas.width, attackCanvas.height);
  drawCourtLines(ctx, state.attack.direccion);
  const points = state.attack.points.map((pt) => courtToCanvas(pt.x, pt.y));
  for (let i = 1; i < points.length; i++) {
    drawCourtArrow(ctx, points[i - 1], points[i], COURT_COLOR_PREVIOUS);
  }
  points.forEach((point, i) => {
    const isLast = i === points.length - 1;
    drawCourtMarker(ctx, point, isLast ? COURT_COLOR_CURRENT : COURT_COLOR_PREVIOUS, String(i + 1));
  });
}

function renderAttackPoints() {
  const points = state.attack.points;
  attackPointsList.innerHTML = '';
  points.forEach((pt, i) => {
    const item = document.createElement('li');
    const isLast = i === points.length - 1;
    item.className = 'attack-point' + (isLast ? ' last' : '');
    item.textContent = `${i + 1}${isLast ? ' (cierre)' : ''} · ${pt.x}, ${pt.y} · ${formatTime(pt.t)}` +
      (pt.jugador ? ' · ' + pt.jugador : '');
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'attack-point-remove';
    removeBtn.textContent = '×';
    removeBtn.title = 'Quitar este punto';
    removeBtn.addEventListener('click', () => removeAttackPoint(i));
    item.appendChild(removeBtn);
    attackPointsList.appendChild(item);
  });
  btnAttackUndo.disabled = points.length === 0;
}

function renderAttackPanel() {
  attackPanel.classList.toggle('hidden', !state.attack.open);
  attackTeam.value = state.attack.equipo;
  attackSuperioridad.value = state.attack.superioridad;
  attackDireccion.value = state.attack.direccion;
  attackPossessionLabel.textContent = state.possessionId;
  renderAttackPoints();
  redrawAttackCanvas();
}

function openAttackPanel() {
  state.attack.open = true;
  persistState();
  renderAttackPanel();
  attackPanel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function closeAttackPanel() {
  state.attack.open = false;
  persistState();
  renderAttackPanel();
}

function addAttackPoint(e) {
  const point = canvasEventToCourt(attackCanvas, e);
  state.attack.points.push({
    x: point.x,
    y: point.y,
    t: videoPlayer.src ? videoPlayer.currentTime : 0,
    jugador: attackPlayerInput.value.trim()
  });
  attackPlayerInput.value = '';
  persistState();
  renderAttackPanel();
}

function removeAttackPoint(index) {
  state.attack.points.splice(index, 1);
  persistState();
  renderAttackPanel();
}

function discardAttack() {
  if (state.attack.points.length > 0 && !confirm('¿Descartar los puntos de este ataque?')) return;
  state.attack.points = [];
  persistState();
  renderAttackPanel();
}

function saveAttack() {
  const { points, equipo, superioridad, direccion } = state.attack;
  if (points.length === 0) {
    showToast('Añade al menos un punto (el último es la posición del cierre)');
    return;
  }
  const terminalKey = attackTerminalSelect.value;
  const read = readSchemaFields(attackTerminalFields, ACTION_FIELD_SCHEMAS[terminalKey],
    ATTACK_FIELD_PREFIX, ATTACK_AUTO_FIELDS);
  if (read.error) {
    showToast('Falta el campo obligatorio: ' + read.error.label);
    read.input.focus();
    return;
  }

  // Posesión propia para este ataque (nunca se mezcla con eventos ya guardados).
  const possessionId = getPossessionEvents(state.possessionId).length > 0
    ? nextFreePossessionId()
    : state.possessionId;
  const chain = (order, point) => ({
    id_posesion: possessionId, orden: order, superioridad, direccion_ataque: direccion,
    x: point.x, y: point.y
  });

  const last = points[points.length - 1];
  const newEvents = points.slice(0, -1).map((pt, i) => ({
    id: generateId(),
    eventType: 'ataque',
    timestampSeconds: pt.t,
    fields: Object.assign({ accion: ACTION_LABEL_BY_KEY.pase, equipo, jugador: pt.jugador }, chain(i + 1, pt))
  }));
  const terminalFields = Object.assign({ accion: ACTION_LABEL_BY_KEY[terminalKey], equipo }, read.fields);
  if (terminalKey === 'perdida_balon_ataque') {
    // Hacia la portería atacada, x normalizada > 0 es la cancha contraria.
    const attackedX = direccion === 'derecha' ? last.x : -last.x;
    terminalFields.zona_cancha = attackedX < 0 ? 'cancha propia' : 'cancha contraria';
  }
  newEvents.push({
    id: generateId(),
    eventType: 'ataque',
    timestampSeconds: last.t,
    fields: Object.assign(terminalFields, chain(points.length, last))
  });

  state.events.push(...newEvents);
  state.possessionId = nextFreePossessionId();
  state.attack.points = [];
  // Tras un cierre suele atacar el otro equipo, y hacia la portería contraria; se puede cambiar.
  state.attack.equipo = EQUIPO_OPTIONS.find((team) => team !== equipo) || equipo;
  state.attack.direccion = DIRECCION_OPTIONS.find((dir) => dir !== direccion) || direccion;
  persistState();
  renderEventsTable();
  renderPossessionLabel();
  renderAttackTerminalFields();
  renderAttackPanel();
  showToast('Ataque guardado (' + newEvents.length + ' eventos)');
}

function initAttackPanel() {
  fillSelect(attackTeam, EQUIPO_OPTIONS, false);
  fillSelect(attackSuperioridad, SUPERIORIDAD_OPTIONS, true);
  fillSelect(attackDireccion, DIRECCION_OPTIONS, false);
  attackCanvas.width = COURT_LENGTH_M * COURT_SCALE_PX + 2 * COURT_MARGIN_PX;
  attackCanvas.height = COURT_WIDTH_M * COURT_SCALE_PX + 2 * COURT_MARGIN_PX;
  attackTerminalSelect.innerHTML = '';
  ATTACK_TERMINAL_KEYS.forEach((key) => {
    attackTerminalSelect.appendChild(new Option(ACTION_LABEL_BY_KEY[key], key));
  });
  renderAttackTerminalFields();

  attackTeam.addEventListener('change', () => { state.attack.equipo = attackTeam.value; persistState(); });
  attackSuperioridad.addEventListener('change', () => {
    state.attack.superioridad = attackSuperioridad.value;
    persistState();
  });
  attackDireccion.addEventListener('change', () => {
    state.attack.direccion = attackDireccion.value;
    persistState();
    redrawAttackCanvas();
  });
  attackCanvas.addEventListener('click', addAttackPoint);
  btnAttackUndo.addEventListener('click', () => removeAttackPoint(state.attack.points.length - 1));
  attackTerminalSelect.addEventListener('change', renderAttackTerminalFields);
  btnAttackSave.addEventListener('click', saveAttack);
  btnAttackDiscard.addEventListener('click', discardAttack);
  btnAttackClose.addEventListener('click', closeAttackPanel);
  btnAttackPanel.addEventListener('click', openAttackPanel);
  renderAttackPanel();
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
  if (lowerKey === 'n') {
    e.preventDefault();
    startNewPossession();
    return;
  }
  if (lowerKey === 'a') {
    e.preventDefault();
    openAttackPanel();
    return;
  }
  if (e.key === 'Backspace' && state.attack.open && state.attack.points.length > 0) {
    e.preventDefault();
    removeAttackPoint(state.attack.points.length - 1);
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
  if (state.events.length === 0 && state.attack.points.length === 0) return;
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
  initAttackPanel();
  renderEventsTable();
  renderPossessionLabel();
  if (state.events.length > 0) {
    showToast('Sesión anterior restaurada (' + state.events.length + ' eventos)');
  }
}

init();
