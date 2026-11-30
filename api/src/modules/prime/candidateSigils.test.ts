import { describe, expect, it } from 'vitest'
import { listCandidateSigilCodes, readCandidateSigil } from './candidateSigils.js'

describe('candidate sigil files', () => {
  it('reads only named files inside the local diversity directory', () => {
    expect(readCandidateSigil('../web/public/prime/sigils/P-VITALITY-001')).toBeNull()
    expect(readCandidateSigil('P-VITALITY-001/../../etc/passwd')).toBeNull()
    expect(readCandidateSigil('not a code')).toBeNull()
    const codes = listCandidateSigilCodes()
    if (codes.length === 0) return
    expect(codes).toHaveLength(374)
    expect(new Set(codes).size).toBe(374)
    const svg = readCandidateSigil('P-VITALITY-001')
    expect(svg).toContain('viewBox="0 0 1024 1024"')
    expect(svg).toContain('stroke="#f4f7fb"')
    expect(svg).not.toContain('<script')
  })
})