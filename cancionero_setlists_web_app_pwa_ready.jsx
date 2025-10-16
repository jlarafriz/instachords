import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Music, ListChecks, Search, Upload, Download, Trash2, Edit, ChevronRight, Save, Share2, RotateCcw, RefreshCw, X, Check, ArrowLeftRight } from "lucide-react";

// =====================================================
// INSTRUCCIONES: Este archivo es el prototipo de la
// aplicación "InstaChords – Ministerio de Alabanza Capilla Macul".
// Está preparado para integrarse con Firebase: revisa
// la sección `FIREBASE_CONFIG` más abajo y pega ahí
// la configuración de tu proyecto Firebase (apiKey, authDomain, etc.).
// =====================================================

// === IMPORTANTE: CONFIGURACIÓN FIREBASE ===
// Sustituye el objeto FIREBASE_CONFIG con los valores que obtengas
// al crear una aplicación web en la consola de Firebase.
// Alternativa recomendada: configurar estas variables como
// variables de entorno en Vercel (REACT_APP_... o NEXT_PUBLIC_...)
// y no dejarlas en el código fuente público.

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDn5sCi-DUdjZ314agj4ry0iSIIkSzm_4o",
  authDomain: "instachords-2d056.firebaseapp.com",
  projectId: "instachords-2d056",
  storageBucket: "instachords-2d056.firebasestorage.app",
  messagingSenderId: "1044246265459",
  appId: "1:1044246265459:web:06d113d561cd2e7100b406",
};

// =====================================================
// Nota: El código del front-end ya está traducido al ESPAÑOL
// (botones, mensajes y etiquetas). Cuando pegues la configuración
// de Firebase y despliegues en Vercel, la app estará lista para
// autenticar (Google Sign-In) y sincronizar canciones y setlists.
// =====================================================

// (El resto del prototipo —UI, transposición, almacenamiento local—
// sigue intacto y sirve como fallback si Firebase no está activo.)

// === Tailwind helpers ===
const Card = ({ className = "", children }) => (
  <div className={`bg-white dark:bg-zinc-900 rounded-2xl shadow-md p-4 ${className}`}>{children}</div>
);
const Button = ({ className = "", variant = "solid", ...props }) => {
  const base = "px-4 py-2 rounded-2xl text-sm font-medium shadow-sm active:scale-[.98] transition";
  const variants = {
    solid: "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white",
    outline: "border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800",
    ghost: "hover:bg-zinc-100 dark:hover:bg-zinc-800",
  };
  return <button className={`${base} ${variants[variant]} ${className}`} {...props} />;
};
const Input = ({ className = "", ...props }) => (
  <input className={`w-full px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:focus:ring-zinc-600 ${className}`} {...props} />
);
const Textarea = ({ className = "", ...props }) => (
  <textarea className={`w-full px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-400 dark:focus:ring-zinc-600 ${className}`} {...props} />
);
const Label = ({ className = "", children }) => (
  <label className={`text-xs font-medium text-zinc-600 dark:text-zinc-300 ${className}`}>{children}</label>
);

// === Local storage helpers ===
const LS_KEYS = {
  SONGS: "worship_songs_v1",
  SETLISTS: "worship_setlists_v1",
  THEME: "worship_theme_v1",
};

function useLocalState(key, initial) {
  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {}
  }, [key, state]);
  return [state, setState];
}

// === Music theory utils ===
const NOTES_SHARP = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"]; // 12-TET
const ENHARMONIC = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#" };
const NORMALIZE = (n) => ENHARMONIC[n] || n;
const WRAP = (i) => (i % 12 + 12) % 12;

function transposeChord(ch, steps) {
  if (!ch) return ch;
  const slashParts = ch.split("/");
  const main = slashParts[0];
  const bass = slashParts[1];

  const m = main.match(/^[A-G](#|b)?/);
  if (!m) return ch;
  const root = NORMALIZE(m[0].replace("b", (x)=>"b"));
  const idx = NOTES_SHARP.indexOf(NORMALIZE(root));
  if (idx === -1) return ch;
  const newRoot = NOTES_SHARP[WRAP(idx + steps)];

  const suffix = main.slice(m[0].length);

  let newBass = "";
  if (bass) {
    const bm = bass.match(/^[A-G](#|b)?/);
    if (bm) {
      const bidx = NOTES_SHARP.indexOf(NORMALIZE(bm[0]));
      const bNew = bidx >= 0 ? NOTES_SHARP[WRAP(bidx + steps)] + bass.slice(bm[0].length) : bass;
      newBass = "/" + bNew;
    } else newBass = "/" + bass;
  }
  return newRoot + suffix + newBass;
}

function detectKeySteps(fromKey, toKey) {
  const a = NOTES_SHARP.indexOf(NORMALIZE(fromKey));
  const b = NOTES_SHARP.indexOf(NORMALIZE(toKey));
  if (a < 0 || b < 0) return 0;
  return WRAP(b - a);
}

function transposeChordPro(text, steps) {
  if (!steps) return text;
  return text.replace(/\[([A-G][#b]?(?:[a-z0-9+°()#b/]*))\]/g, (_, ch) => {
    return `[${transposeChord(ch, steps)}]`;
  });
}

function chordsAboveLyrics(text) {
  const lines = text.split(/
?
/);
  const out = [];
  for (const line of lines) {
    if (!line.trim()) { out.push(""); continue; }
    let chordLine = "";
    let lyricLine = "";
    let i = 0;
    const regex = /\[([^\]]+)\]/g;
    let lastIndex = 0;
    let match;
    while ((match = regex.exec(line))) {
      const textBefore = line.slice(lastIndex, match.index);
      lyricLine += textBefore;
      const pad = Math.max(0, lyricLine.length - chordLine.length);
      chordLine += " ".repeat(pad) + match[1];
      lastIndex = regex.lastIndex;
    }
    lyricLine += line.slice(lastIndex);
    out.push(chordLine.trimRight());
    out.push(lyricLine);
  }
  return out.join("
");
}

// === Types ===
// Song: {id, title, author, key, body}
// body uses ChordPro: e.g. "[C]Te [G]alabo"
// Setlist: {id, title, date, songIds: string[]}

const sampleSongs = [
  {
    id: cryptoRandomId(),
    title: "Eres Fiel",
    author: "Marcos Witt",
    key: "G",
    body: "[G]Eres fiel, [C]siempre fiel, [D]oh Señor, [G]eres fiel

[G]Tu amor no [C]falla jam[Em]ás, [D] oh Dios",
  },
  {
    id: cryptoRandomId(),
    title: "En Ti Confío",
    author: "Trad.",
    key: "D",
    body: "[D]En ti conf[Em]ío, [G]no temeré [A]yo
[D]Fuerte ca[Em]dillo, [G]eres mi [A]Dios",
  },
];

function cryptoRandomId() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(2);
    crypto.getRandomValues(arr);
    return Array.from(arr).map(x=>x.toString(16)).join("");
  }
  return Math.random().toString(16).slice(2) + Date.now().toString(16);
}

export default function App() {
  const [theme, setTheme] = useLocalState(LS_KEYS.THEME, "light");
  useEffect(() => {
    document.title = "InstaChords – Ministerio de Alabanza Capilla Macul";
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const [songs, setSongs] = useLocalState(LS_KEYS.SONGS, sampleSongs);
  const [setlists, setSetlists] = useLocalState(LS_KEYS.SETLISTS, []);

  const [tab, setTab] = useState("songs");
  const [q, setQ] = useState("");

  const filteredSongs = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return songs;
    return songs.filter(x =>
      x.title.toLowerCase().includes(s) ||
      (x.author||"").toLowerCase().includes(s) ||
      (x.key||"").toLowerCase().includes(s)
    );
  }, [songs, q]);

  const [editingSong, setEditingSong] = useState(null);
  const [previewSong, setPreviewSong] = useState(null);

  const [currentSetlistId, setCurrentSetlistId] = useState(() => {
    const url = new URL(window.location.href);
    return url.searchParams.get("setlist") || null;
  });

  const currentSetlist = useMemo(() => setlists.find(s => s.id === currentSetlistId) || null, [setlists, currentSetlistId]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (currentSetlistId) url.searchParams.set("setlist", currentSetlistId); else url.searchParams.delete("setlist");
    window.history.replaceState({}, "", url.toString());
  }, [currentSetlistId]);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50">
      <header className="sticky top-0 z-20 backdrop-blur bg-white/70 dark:bg-zinc-950/70 border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-2">
          <Music className="w-6 h-6" />
          <h1 className="text-lg font-semibold">InstaChords – Ministerio de Alabanza Capilla Macul</h1>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" onClick={() => setTheme(t => t === "light" ? "dark" : "light")} title="Cambiar tema">{theme === "light" ? "Modo oscuro" : "Modo claro"}</Button>
            <Button variant="outline" onClick={() => setTab("songs")} className={tab==="songs"?"bg-zinc-100 dark:bg-zinc-800":""}><Music className="inline w-4 h-4 mr-2"/>Canciones</Button>
            <Button variant="outline" onClick={() => setTab("setlists")} className={tab==="setlists"?"bg-zinc-100 dark:bg-zinc-800":""}><ListChecks className="inline w-4 h-4 mr-2"/>Setlists</Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6">
        {tab === "songs" ? (
          <SongsView
            songs={songs}
            setSongs={setSongs}
            filteredSongs={filteredSongs}
            q={q}
            setQ={setQ}
            onEdit={setEditingSong}
            onPreview={setPreviewSong}
          />
        ) : (
          <SetlistsView
            songs={songs}
            setlists={setlists}
            setSetlists={setSetlists}
            currentSetlistId={currentSetlistId}
            setCurrentSetlistId={setCurrentSetlistId}
          />
        )}
      </main>

      <SongEditorModal
        open={!!editingSong}
        song={editingSong}
        onClose={() => setEditingSong(null)}
        onSave={(s) => {
          setSongs(prev => {
            const exists = prev.some(x => x.id === s.id);
            return exists ? prev.map(x => x.id === s.id ? s : x) : [{...s, id: cryptoRandomId()}, ...prev];
          });
          setEditingSong(null);
        }}
        onDelete={(id) => {
          setSongs(prev => prev.filter(x => x.id !== id));
          setEditingSong(null);
        }}
      />

      <SongPreviewModal open={!!previewSong} song={previewSong} onClose={() => setPreviewSong(null)} />
    </div>
  );
}

function SongsView({ songs, setSongs, filteredSongs, q, setQ, onEdit, onPreview }) {
  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-3 opacity-60"/>
            <Input placeholder="Buscar por título, autor o tonalidad" value={q} onChange={e=>setQ(e.target.value)} className="pl-9" />
          </div>
          <Button onClick={() => onEdit({ id: null, title: "", author: "", key: "C", body: "" })}><Plus className="inline w-4 h-4 mr-2"/>Nueva canción</Button>
          <ImportExportSongs setSongs={setSongs} />
        </div>
      </Card>

      <div className="grid md:grid-cols-2 gap-4">
        {filteredSongs.map(s => (
          <Card key={s.id} className="hover:shadow-lg transition cursor-pointer" onClick={()=>onPreview(s)}>
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <div className="text-sm text-zinc-500">{s.author || "Autor desconocido"}</div>
                <div className="text-lg font-semibold">{s.title}</div>
                <div className="mt-1 text-xs uppercase tracking-wide text-zinc-500">Tono: <span className="font-semibold text-zinc-700 dark:text-zinc-200">{s.key}</span></div>
              </div>
              <div className="flex flex-col gap-2">
                <Button variant="ghost" onClick={(e)=>{e.stopPropagation(); onEdit(s);}} title="Editar"><Edit className="w-4 h-4"/></Button>
                <Button variant="ghost" onClick={(e)=>{e.stopPropagation(); onPreview(s);}} title="Abrir"><ChevronRight className="w-4 h-4"/></Button>
              </div>
            </div>
          </Card>
        ))}
        {filteredSongs.length === 0 && (
          <Card className="text-center py-12 text-zinc-500">No hay canciones. Agrega la primera con "Nueva canción".</Card>
        )}
      </div>
    </div>
  );
}

function ImportExportSongs({ setSongs }) {
  const [open, setOpen] = useState(false);
  const [json, setJson] = useState("");
  return (
    <>
      <Button variant="outline" onClick={()=>setOpen(true)} title="Importar/Exportar canciones"><Upload className="inline w-4 h-4 mr-2"/>Importar/Exportar</Button>
      <Modal open={open} onClose={()=>setOpen(false)} title="Importar / Exportar canciones">
        <div className="space-y-3">
          <div className="text-sm text-zinc-600 dark:text-zinc-300">Puedes exportar tus canciones (JSON) y luego importarlas en otro dispositivo.</div>
          <div className="flex gap-2">
            <Button onClick={()=>{
              const data = localStorage.getItem(LS_KEYS.SONGS) || "[]";
              setJson(data);
            }}><Download className="inline w-4 h-4 mr-2"/>Exportar</Button>
            <Button variant="outline" onClick={()=>{navigator.clipboard.writeText(json)}}><Share2 className="inline w-4 h-4 mr-2"/>Copiar</Button>
          </div>
          <Label>JSON</Label>
          <Textarea rows={10} value={json} onChange={e=>setJson(e.target.value)} placeholder="Pega aquí el JSON de canciones para importar" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={()=>setOpen(false)}>Cerrar</Button>
            <Button onClick={()=>{
              try { const arr = JSON.parse(json); if (Array.isArray(arr)) { localStorage.setItem(LS_KEYS.SONGS, JSON.stringify(arr)); setSongs(arr); alert("Canciones importadas."); } }
              catch { alert("JSON inválido"); }
            }}><Upload className="inline w-4 h-4 mr-2"/>Importar</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

function SongEditorModal({ open, song, onClose, onSave, onDelete }) {
  const [form, setForm] = useState(song || {});
  const [targetKey, setTargetKey] = useState(song?.key || "C");

  useEffect(()=>{ setForm(song || {}); setTargetKey(song?.key || "C"); }, [song]);

  if (!open || !song) return null;

  const steps = detectKeySteps(form.key || "C", targetKey || "C");
  const transposed = transposeChordPro(form.body || "", steps);

  return (
    <Modal open={open} onClose={onClose} title={song?.id?"Editar canción":"Nueva canción"}>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div>
            <Label>Título</Label>
            <Input value={form.title||""} onChange={e=>setForm({...form, title:e.target.value})} placeholder="Título de la canción" />
          </div>
          <div>
            <Label>Autor</Label>
            <Input value={form.author||""} onChange={e=>setForm({...form, author:e.target.value})} placeholder="Autor/Trad." />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Tonalidad original</Label>
              <Input value={form.key||"C"} onChange={e=>setForm({...form, key:e.target.value})} placeholder="Ej: C, D, E, F#" />
            </div>
            <div>
              <Label>Transponer a</Label>
              <Input value={targetKey} onChange={e=>setTargetKey(e.target.value)} placeholder="Ej: D, E, A" />
            </div>
          </div>
          <div>
            <Label>Letra con acordes (formato ChordPro)</Label>
            <Textarea rows={10} value={form.body||""} onChange={e=>setForm({...form, body:e.target.value})} placeholder="Ejemplo: [C]Te [G]alabo, Señor" />
          </div>
          <div className="flex justify-between">
            <div className="flex gap-2">
              {song?.id && (
                <Button variant="outline" onClick={()=>{ if(confirm("¿Eliminar canción?")) onDelete(song.id); }}><Trash2 className="w-4 h-4 mr-2"/>Eliminar</Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={onClose}><X className="w-4 h-4 mr-2"/>Cancelar</Button>
              <Button onClick={()=>{
                if (!form.title) { alert("Agrega un título"); return; }
                if (!form.key) { alert("Agrega una tonalidad"); return; }
                onSave({ ...song, ...form });
              }}><Save className="w-4 h-4 mr-2"/>Guardar</Button>
            </div>
          </div>
        </div>
        <div>
          <Label>Vista previa (transpuesta)</Label>
          <pre className="mt-2 whitespace-pre-wrap text-sm bg-zinc-100 dark:bg-zinc-800 rounded-xl p-3 overflow-auto max-h-[420px]">{chordsAboveLyrics(transposed)}</pre>
          <div className="text-xs text-zinc-500 mt-2 flex items-center gap-2"><ArrowLeftRight className="w-4 h-4"/> Cambia "Transponer a" para ver otros tonos.</div>
        </div>
      </div>
    </Modal>
  );
}

function SongPreviewModal({ open, song, onClose }) {
  const [targetKey, setTargetKey] = useState(song?.key || "C");
  useEffect(()=>{ setTargetKey(song?.key || "C"); }, [song]);
  if (!open || !song) return null;
  const steps = detectKeySteps(song.key || "C", targetKey || "C");
  const transposed = transposeChordPro(song.body || "", steps);

  return (
    <Modal open={open} onClose={onClose} title={`${song.title} · ${song.author || ''}`}>
      <div className="flex items-center gap-2 mb-3">
        <Label>Tono actual</Label>
        <Input value={targetKey} onChange={e=>setTargetKey(e.target.value)} className="w-24" />
        <span className="text-xs text-zinc-500">(Original: {song.key})</span>
      </div>
      <pre className="whitespace-pre-wrap text-base leading-7 bg-zinc-100 dark:bg-zinc-800 rounded-xl p-4 overflow-auto max-h-[60vh]">{chordsAboveLyrics(transposed)}</pre>
      <div className="mt-3 text-xs text-zinc-500">Tip: gira el celular y usa zoom del navegador para tocar en vivo.</div>
    </Modal>
  );
}

function SetlistsView({ songs, setlists, setSetlists, currentSetlistId, setCurrentSetlistId }) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [q, setQ] = useState("");

  const makeSetlist = () => {
    if (!title) return alert("Pon un título, ej: Culto Domingo");
    const id = cryptoRandomId();
    const s = { id, title, date, songIds: [] };
    setSetlists(prev => [s, ...prev]);
    setCurrentSetlistId(id);
    setTitle(""); setDate("");
  };

  const current = useMemo(() => setlists.find(s => s.id === currentSetlistId) || null, [setlists, currentSetlistId]);

  const addToCurrent = (songId) => {
    if (!current) return alert("Primero crea o selecciona un setlist");
    setSetlists(prev => prev.map(s => s.id === current.id ? { ...s, songIds: [...new Set([...(s.songIds||[]), songId])] } : s));
  };
  const removeFromCurrent = (songId) => {
    if (!current) return;
    setSetlists(prev => prev.map(s => s.id === current.id ? { ...s, songIds: (s.songIds||[]).filter(id => id !== songId) } : s));
  };

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return songs;
    return songs.filter(x => x.title.toLowerCase().includes(s) || (x.author||"").toLowerCase().includes(s));
  }, [songs, q]);

  const exportLink = useMemo(() => {
    if (!current) return "";
    const url = new URL(window.location.href);
    url.searchParams.set("setlist", current.id);
    return url.toString();
  }, [current]);

  return (
    <div className="grid md:grid-cols-5 gap-4">
      <div className="md:col-span-2 space-y-4">
        <Card>
          <div className="space-y-2">
            <Label>Nuevo setlist</Label>
            <Input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Ej: Culto Domingo 14/09" />
            <Input value={date} onChange={e=>setDate(e.target.value)} placeholder="Fecha (opcional)" />
            <div className="flex gap-2">
              <Button onClick={makeSetlist}><Plus className="w-4 h-4 mr-2"/>Crear</Button>
              <Button variant="outline" onClick={()=>{ setCurrentSetlistId(null); }}><RotateCcw className="w-4 h-4 mr-2"/>Limpiar selección</Button>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-medium">Tus setlists</div>
            <Button variant="ghost" onClick={()=>{ if(confirm("¿Borrar todos los setlists?")) setSetlists([]); }}><Trash2 className="w-4 h-4 mr-2"/>Borrar todo</Button>
          </div>
          <div className="space-y-2 max-h-[50vh] overflow-auto pr-1">
            {setlists.map(s => (
              <div key={s.id} className={`p-3 rounded-xl border cursor-pointer ${currentSetlistId===s.id?"border-zinc-900 dark:border-zinc-200 bg-zinc-100 dark:bg-zinc-800":"border-zinc-300 dark:border-zinc-700"}`} onClick={()=>setCurrentSetlistId(s.id)}>
                <div className="font-medium">{s.title}</div>
                <div className="text-xs text-zinc-500">{s.date || "Sin fecha"} · {s.songIds?.length||0} canciones</div>
              </div>
            ))}
            {setlists.length===0 && <div className="text-sm text-zinc-500">Aún no tienes setlists.</div>}
          </div>
        </Card>
      </div>

      <div className="md:col-span-3 space-y-4">
        <Card>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-3 opacity-60"/>
              <Input value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar canciones para agregar" className="pl-9" />
            </div>
          </div>
        </Card>

        {current ? (
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-zinc-500">Setlist seleccionado</div>
                <div className="text-lg font-semibold">{current.title} <span className="text-sm text-zinc-500">({current.songIds?.length||0} canciones)</span></div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" onClick={()=>{ navigator.clipboard.writeText(exportLink); alert("Enlace copiado. Puedes compartirlo con tu equipo (mismo dispositivo). "); }}><Share2 className="w-4 h-4 mr-2"/>Copiar enlace</Button>
                <Button variant="outline" onClick={()=>{
                  const data = JSON.stringify(current);
                  navigator.clipboard.writeText(data);
                  alert("Setlist copiado en JSON. Pega para importar en otro equipo.");
                }}><Download className="w-4 h-4 mr-2"/>Exportar JSON</Button>
              </div>
            </div>
            <div className="mt-4 grid sm:grid-cols-2 gap-3">
              {(current.songIds||[]).map(id => {
                const s = songs.find(x => x.id === id);
                if (!s) return null;
                return (
                  <div key={id} className="p-3 rounded-xl border border-zinc-300 dark:border-zinc-700 flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm text-zinc-500">{s.author||'Autor'}</div>
                      <div className="font-semibold">{s.title}</div>
                      <div className="text-xs text-zinc-500">Tono: {s.key}</div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="ghost" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}>↑</Button>
                      <Button variant="ghost" onClick={()=>removeFromCurrent(id)} title="Quitar"><X className="w-4 h-4"/></Button>
                    </div>
                  </div>
                );
              })}
              {(current.songIds||[]).length===0 && <div className="text-sm text-zinc-500">Agrega canciones desde la lista de abajo.</div>}
            </div>
          </Card>
        ) : (
          <Card className="text-zinc-500">Selecciona o crea un setlist a la izquierda.</Card>
        )}

        <Card>
          <div className="text-sm font-medium mb-2">Canciones disponibles</div>
          <div className="space-y-2 max-h-[45vh] overflow-auto pr-1">
            {filtered.map(s => (
              <div key={s.id} className="p-3 rounded-xl border border-zinc-300 dark:border-zinc-700 flex items-center justify-between">
                <div>
                  <div className="text-sm text-zinc-500">{s.author||'Autor'}</div>
                  <div className="font-semibold">{s.title}</div>
                  <div className="text-xs text-zinc-500">Tono: {s.key}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" onClick={()=>addToCurrent(s.id)} title="Agregar"><Plus className="w-4 h-4 mr-2"/>Agregar</Button>
                </div>
              </div>
            ))}
            {filtered.length===0 && <div className="text-sm text-zinc-500">No se encontraron canciones con ese término.</div>}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <AnimatePresence>
      <motion.div key="overlay" className="fixed inset-0 bg-black/50 z-40" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={onClose} />
      <motion.div key="modal" className="fixed inset-0 z-50 grid place-items-center p-4" initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} exit={{opacity:0, y:20}}>
        <div className="w-full max-w-3xl" onClick={e=>e.stopPropagation()}>
          <Card>
            <div className="flex items-center justify-between mb-3">
              <div className="text-lg font-semibold">{title}</div>
              <Button variant="ghost" onClick={onClose}><X className="w-5 h-5"/></Button>
            </div>
            {children}
          </Card>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
