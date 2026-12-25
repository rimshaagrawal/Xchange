import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { isSfxMuted, playSfx, setSfxMuted, subscribeSfxMuted } from './sfx';
import './sound.css';

export function SoundToggle() {
  const [muted, setMuted] = useState<boolean>(() => isSfxMuted());

  useEffect(() => subscribeSfxMuted(setMuted), []);

  const label = muted ? 'Turn sound effects on' : 'Turn sound effects off';

  return (
    <button
      type="button"
      data-sfx-toggle="true"
      className="sfx-toggle"
      aria-label={label}
      aria-pressed={muted}
      title={muted ? 'Sound effects: off' : 'Sound effects: on'}
      onClick={() => {
        const next = !muted;
        setSfxMuted(next);
        if (!next) playSfx('xp');
      }}
    >
      {muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
    </button>
  );
}
