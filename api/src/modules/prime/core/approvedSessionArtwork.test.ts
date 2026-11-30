import { describe, expect, it } from 'vitest'
import { approvedSessionArtwork, bundledApprovedArtwork } from './approvedSessionArtwork.js'
import { createDefaultPrescription } from './prescription.js'

describe('approved session artwork', () => {
  it('ships the current approved artwork for every live session frame', () => {
    expect(Object.keys(approvedSessionArtwork)).toHaveLength(374)
    const prescription = createDefaultPrescription()
    for (const playlist of Object.values(prescription.playlists)) {
      for (const item of playlist) {
        const artwork = bundledApprovedArtwork(item.sigilCode)
        expect(artwork?.status).toBe('published')
        expect(artwork?.svg).toContain('<svg')
        expect(artwork?.version).toBeGreaterThan(1)
        expect(artwork?.publishedVersion).toBe(artwork?.version)
      }
    }
  })
})
