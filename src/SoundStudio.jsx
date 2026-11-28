import { useCallback, useEffect, useRef, useState } from 'react';
import './Info.css';
import './studio.css';
import { createEngine } from './soundEngine';

const AMBIENT = [
  { id: 'rain', label: 'Rain', hint: 'A steady rainfall texture' },
  { id: 'ocean', label: 'Ocean waves', hint: 'Slow waves that rise and fall' },
  { id: 'wind', label: 'Wind', hint: 'Soft, drifting breeze' },
  { id: 'brown', label: 'Brown noise', hint: 'Deep, low rumble' },
  { id: 'pink', label: 'Pink noise', hint: 'Soft and balanced' },
  { id: 'white', label: 'White noise', hint: 'Bright, even hiss' },
];

const BEATS = [
  { label: 'Off', hz: 0 },
  { label: 'Delta · 2 Hz', hz: 2 },
  { label: 'Theta · 6 Hz', hz: 6 },
  { label: 'Alpha · 10 Hz', hz: 10 },
  { label: 'Beta · 18 Hz', hz: 18 },
];

const TIMERS = [0, 5, 15, 30, 60];

const ZERO = { rain: 0, ocean: 0, wind: 0, brown: 0, pink: 0, white: 0 };

const QUICK_STARTS = [
  {
    key: 'stress',
    title: 'Stress Relief',
    meta: 'Layered ambient',
    text: 'Rain, soft waves and a low rumble, layered together.',
    levels: { rain: 0.45, ocean: 0.25, brown: 0.2 },
    hz: 0,
    minutes: 0,
  },
  {
    key: 'reset',
    title: 'Mental Reset',
    meta: '5 minute break',
    text: 'Ocean waves and a light breeze. Stops by itself after five minutes.',
    levels: { ocean: 0.5, wind: 0.2 },
    hz: 0,
    minutes: 5,
  },
  {
    key: 'sleep',
    title: 'Sleep',
    meta: '30 minute fade-out',
    text: 'Brown noise and slow waves with a gentle 2 Hz beat. Fades out after 30 minutes.',
    levels: { brown: 0.4, ocean: 0.2 },
    hz: 2,
    minutes: 30,
  },
];

const features = [
  {
    n: '1',
    title: 'Stress Relief',
    lead: 'Layer calming ambient sounds.',
    text: 'Start with one steady sound, such as soft rain or low brown noise, then add another layer until the mix feels settled. A steady background can make a busy day feel less sharp.',
  },
  {
    n: '2',
    title: 'Sleep Frequencies',
    lead: 'Explore binaural beats associated with relaxation and sleep.',
    text: 'A binaural beat plays two slightly different tones, one in each ear. Your brain perceives a slow pulse at the difference between them: 200 Hz in one ear and 202 Hz in the other creates a 2 Hz beat. Slower beats, in the delta and theta range, are commonly used in sleep and relaxation audio. The research is mixed, so treat it as one thing to try, not a guaranteed effect.',
  },
  {
    n: '3',
    title: 'Mental Reset',
    lead: 'Create sound combinations for a quiet break.',
    text: 'Five minutes is enough. Pick a mix you find soothing, close your eyes, and breathe slowly. The aim is a pause between tasks, so you return to work with a little more room in your head.',
  },
  {
    n: '4',
    title: 'Custom Sessions',
    lead: 'Adjust frequencies, volume and background sounds.',
    text: 'Every layer has its own volume, and the beat has its own frequency and volume. Build the session around how you feel right now, since nothing here is one-size-fits-all.',
  },
  {
    n: '5',
    title: 'Sound Environment',
    lead: 'Mix rain, ocean waves, wind and other calming audio.',
    text: 'Rain is a steady texture, ocean waves rise and fall slowly (many people match them to slow breathing), and wind adds gentle movement. Noise "colours" differ in pitch: white is bright and even, pink is softer, and brown is deep and low.',
  },
];

function bandName(hz) {
  if (hz < 4) return 'delta range (under 4 Hz)';
  if (hz < 8) return 'theta range (4 to 8 Hz)';
  if (hz < 12) return 'alpha range (8 to 12 Hz)';
  return 'beta range (12 Hz and above)';
}

function formatTime(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function SoundStudio() {
  const engineRef = useRef(null);
  const [levels, setLevels] = useState(ZERO);
  const [beat, setBeat] = useState({ hz: 0, vol: 0.3 });
  const [master, setMaster] = useState(0.5);
  const [timer, setTimer] = useState({ minutes: 0, endsAt: 0 });
  const [left, setLeft] = useState(0);
  const [supported] = useState(
    () => typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext)
  );

  const wake = useCallback(() => {
    if (!supported) return;
    if (!engineRef.current) {
      engineRef.current = createEngine(window.AudioContext || window.webkitAudioContext);
    }
    engineRef.current.resume();
  }, [supported]);

  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    AMBIENT.forEach((a) => e.setLayer(a.id, levels[a.id]));
    e.setBeat(beat.hz, beat.vol);
    e.setMaster(master * master);
  }, [levels, beat, master]);

  useEffect(
    () => () => {
      if (engineRef.current) {
        engineRef.current.close();
        engineRef.current = null;
      }
    },
    []
  );

  function stopAll() {
    setLevels(ZERO);
    setBeat((b) => ({ ...b, hz: 0 }));
    setTimer({ minutes: 0, endsAt: 0 });
  }

  useEffect(() => {
    if (!timer.endsAt) {
      setLeft(0);
      return undefined;
    }
    setLeft(timer.endsAt - Date.now());
    let fading;
    const id = setInterval(() => {
      const ms = timer.endsAt - Date.now();
      if (ms > 0) {
        setLeft(ms);
        return;
      }
      clearInterval(id);
      setLeft(0);
      if (engineRef.current) engineRef.current.fadeOut(4);
      fading = setTimeout(stopAll, 4500);
    }, 500);
    return () => {
      clearInterval(id);
      clearTimeout(fading);
    };
  }, [timer.endsAt]);

  function setLevel(id, v) {
    wake();
    setLevels((l) => ({ ...l, [id]: v }));
  }

  function chooseBeat(hz) {
    wake();
    setBeat((b) => ({ ...b, hz }));
  }

  function startTimer(minutes) {
    wake();
    setTimer({ minutes, endsAt: minutes ? Date.now() + minutes * 60000 : 0 });
  }

  function applyQuickStart(q) {
    wake();
    setLevels({ ...ZERO, ...q.levels });
    setBeat((b) => ({ ...b, hz: q.hz }));
    setTimer({ minutes: q.minutes, endsAt: q.minutes ? Date.now() + q.minutes * 60000 : 0 });
  }

  const playing = AMBIENT.some((a) => levels[a.id] > 0) || beat.hz > 0;
  const activeNames = AMBIENT.filter((a) => levels[a.id] > 0).map((a) => a.label.toLowerCase());
  if (beat.hz > 0) activeNames.push(`${beat.hz} Hz beat`);

  return (
    <section className="info-wrap">
      <h1 className="page-title">Sound Studio</h1>
      <p className="page-subtitle">
        Personalised sound therapy for people who need to decompress. Build the sound around what you
        need right now: layer calming sounds, choose a gentle beat, and set the volume so it feels right.
      </p>

      <div className="info-callout" style={{ marginTop: 0 }}>
        <strong>Sound-based relaxation, informed by neuroscience.</strong> Sound Studio offers relaxing
        listening experiences. It is not a medical treatment, and no frequency is guaranteed to change
        your brain activity or relieve burnout. The evidence varies from one sound technique to another.
      </div>

      <div className="info-section">
        <p className="eyebrow">About these sounds</p>
        <h2>What each part is for</h2>
        <div className="info-grid">
          {features.map((f) => (
            <article key={f.title} className="info-card">
              <span className="info-badge">{f.n}</span>
              <h3>{f.title}</h3>
              <p><strong>{f.lead}</strong></p>
              <p>{f.text}</p>
            </article>
          ))}
        </div>
      </div>

      {!supported && (
        <div className="info-callout">
          <strong>This browser can't play Studio sounds.</strong> Try a recent version of Chrome, Edge,
          Firefox or Safari.
        </div>
      )}

      <div className="studio-bar" role="status">
        <div className={`eq ${playing ? 'live' : ''}`} aria-hidden="true">
          <i /><i /><i /><i /><i />
        </div>
        <div className="grow">
          {playing ? `Playing: ${activeNames.join(', ')}` : 'Nothing playing yet. Move a slider or pick a quick start.'}
        </div>
        {timer.endsAt > 0 && <div className="timer-left">Fades out in {formatTime(left)}</div>}
        <button className="studio-btn ghost" onClick={stopAll} disabled={!playing}>
          Stop all
        </button>
      </div>

      <div className="info-section">
        <p className="eyebrow">Quick starts</p>
        <h2>Begin with a mix, then make it yours</h2>
        <div className="quick">
          {QUICK_STARTS.map((q) => (
            <button key={q.key} className="info-card quick-btn" onClick={() => applyQuickStart(q)}>
              <span className="meta">{q.meta}</span>
              <h3>{q.title}</h3>
              <p>{q.text}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="info-section">
        <p className="eyebrow">Sound environment</p>
        <h2>Layer your sounds</h2>
        <div className="studio-layers">
          {AMBIENT.map((a) => (
            <div key={a.id} className="info-card layer">
              <div className="layer-top">
                <span className="layer-name">{a.label}</span>
                <span className="layer-val">{Math.round(levels[a.id] * 100)}%</span>
              </div>
              <p className="hint">{a.hint}</p>
              <input
                className="slider"
                type="range"
                min="0"
                max="100"
                step="1"
                value={Math.round(levels[a.id] * 100)}
                onChange={(e) => setLevel(a.id, Number(e.target.value) / 100)}
                aria-label={`${a.label} volume`}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="info-section">
        <p className="eyebrow">Sleep frequencies</p>
        <h2>Add a binaural beat</h2>
        <div className="info-card">
          <div className="st-choices">
            {BEATS.map((b) => (
              <button
                key={b.label}
                className={`st-choice ${beat.hz === b.hz ? 'selected' : ''}`}
                onClick={() => chooseBeat(b.hz)}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="control">
            <label htmlFor="beat-hz">
              <span>Custom beat frequency</span>
              <b>{beat.hz > 0 ? `${beat.hz} Hz` : 'Off'}</b>
            </label>
            <input
              id="beat-hz"
              className="slider"
              type="range"
              min="1"
              max="20"
              step="1"
              value={beat.hz || 6}
              onChange={(e) => chooseBeat(Number(e.target.value))}
            />
          </div>

          <div className="control">
            <label htmlFor="beat-vol">
              <span>Beat volume</span>
              <b>{Math.round(beat.vol * 100)}%</b>
            </label>
            <input
              id="beat-vol"
              className="slider"
              type="range"
              min="0"
              max="100"
              step="1"
              value={Math.round(beat.vol * 100)}
              onChange={(e) => {
                wake();
                setBeat((b) => ({ ...b, vol: Number(e.target.value) / 100 }));
              }}
            />
          </div>

          <p className="note">
            {beat.hz > 0
              ? `Your beat is in the ${bandName(beat.hz)}. `
              : 'Choose a beat or move the slider to switch it on. '}
            Binaural beats only work with stereo headphones, because each ear needs to hear its own tone.
            Research on them is mixed, so see how it feels for you.
          </p>
        </div>
      </div>

      <div className="info-section">
        <p className="eyebrow">Volume and timer</p>
        <h2>Set the level, then let it fade</h2>
        <div className="info-card">
          <div className="control">
            <label htmlFor="master-vol">
              <span>Master volume</span>
              <b>{Math.round(master * 100)}%</b>
            </label>
            <input
              id="master-vol"
              className="slider"
              type="range"
              min="0"
              max="100"
              step="1"
              value={Math.round(master * 100)}
              onChange={(e) => {
                wake();
                setMaster(Number(e.target.value) / 100);
              }}
            />
          </div>

          <p style={{ marginBottom: 8 }}>
            <strong>Sleep timer</strong> (the sound fades out and stops by itself)
          </p>
          <div className="st-choices" style={{ marginBottom: 0 }}>
            {TIMERS.map((m) => (
              <button
                key={m}
                className={`st-choice ${timer.minutes === m ? 'selected' : ''}`}
                onClick={() => startTimer(m)}
              >
                {m === 0 ? 'Off' : `${m} min`}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="info-callout">
        <strong>Listen safely.</strong> Start with the volume low. Long listening at high volume can
        damage hearing. Stop if you feel dizzy, uncomfortable or anxious. If you have a hearing or
        seizure condition, or sleep and stress problems that persist, talk with a healthcare professional.
      </div>
    </section>
  );
}

export default SoundStudio;
