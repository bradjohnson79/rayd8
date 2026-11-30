import { PRIME_MUSIC_TRACKS } from '../../../../api/src/modules/prime/core/musicCatalog.ts'
import { withMusicTrack, type PlaybackChoice } from '../../../../api/src/modules/prime/core/playerControls.ts'
import type { PrimePrescription } from '../../../../api/src/modules/prime/core/prescription.ts'

export function MusicLibrary({
  onChange,
  onPreview,
  onStopPreview,
  prescription,
  previewId,
}: {
  onChange: (recipe: PrimePrescription) => void
  onPreview: (musicId: string) => void
  onStopPreview: () => void
  prescription: PrimePrescription
  previewId: string | null
}) {
  return (
    <section aria-label="Music selection" className="mt-3" data-testid="prime-music-library">
      <p className="text-[12px] font-black uppercase tracking-[0.16em] text-white">Music selection</p>
      <p className="mt-1 text-xs text-white">Duration is not stored for these soundtracks.</p>
      <ul className="mt-2 max-h-40 space-y-2 overflow-y-auto pr-1">
        {PRIME_MUSIC_TRACKS.map((track) => {
          const selected = prescription.audio.musicId === track.id
          const previewing = previewId === track.id
          return (
            <li className="rounded-2xl border border-white/40 bg-white/10 p-2" key={track.id}>
              <button
                aria-pressed={selected}
                className={`min-h-11 w-full rounded-xl px-2 text-left text-xs text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9df8ff] ${selected ? 'bg-[rgba(157,248,255,0.18)]' : 'hover:bg-white/15'}`}
                data-testid={`prime-music-${track.name.toLowerCase().replace(/\s+/g, '-')}`}
                onClick={() => onChange(withMusicTrack(prescription, track.id))}
                type="button"
              >
                <span className="block font-bold">{track.name}</span>
                <span className="mt-1 block">{selected ? 'Selected' : 'Select'}</span>
              </button>
              <button
                className="mt-1 min-h-11 rounded-full border border-white/50 px-3 text-xs text-white hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9df8ff]"
                data-testid={`prime-preview-${track.name.toLowerCase().replace(/\s+/g, '-')}`}
                onClick={() => (previewing ? onStopPreview() : onPreview(track.id))}
                type="button"
              >
                {previewing ? 'Stop preview' : 'Preview'}
              </button>
            </li>
          )
        })}
      </ul>
      <label className="mt-3 flex min-h-11 items-center gap-2 text-xs text-white">
        <input
          checked={prescription.audio.musicLoop}
          className="h-11 w-11"
          data-testid="prime-music-loop"
          onChange={(event) => onChange(withMusicTrack(prescription, prescription.audio.musicId, event.target.checked))}
          type="checkbox"
        />
        Loop the selected track
      </label>
    </section>
  )
}

export const PLAYBACK_CHOICES: Array<{ choice: PlaybackChoice; label: string }> = [
  { choice: 'visuals', label: 'Visuals' },
  { choice: 'music', label: 'Music' },
  { choice: 'both', label: 'Music and visuals' },
  { choice: 'neither', label: 'Neither' },
]
