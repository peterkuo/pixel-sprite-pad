'use strict';

// Built-in palettes and the default 4-frame 16x16 "Sprout Slime" pixel sprite sample.
(function (root) {
  const PRESET_PALETTES = [
    {
      id: 'muji',
      nameEn: 'MUJI Calm',
      nameZh: '無印自然',
      colors: [
        '#2c382f', '#4e6354', '#345747', '#6c9a7c',
        '#9cc4a2', '#d7e6cf', '#fffef9', '#d8d4c8',
        '#b8ad99', '#8a7965', '#c87e6c', '#dfae99',
        '#e3c76e', '#7695aa', '#4a6275', '#a98a9a'
      ]
    },
    {
      id: 'pico',
      nameEn: 'Retro 16',
      nameZh: '復古 16 色',
      colors: [
        '#14182e', '#7e2553', '#1e464a', '#ab5236',
        '#5f574f', '#c2c3c7', '#fff1e8', '#e53b44',
        '#ffa300', '#ffec27', '#00b543', '#29adff',
        '#83769c', '#ff77a8', '#ffccaa', '#38b764'
      ]
    },
    {
      id: 'gameboy',
      nameEn: 'Pocket 4',
      nameZh: '掌機四階綠',
      colors: ['#0f380f', '#306230', '#8bac0f', '#cadc9f']
    },
    {
      id: 'ink',
      nameEn: 'Ink Mono',
      nameZh: '墨色單階',
      colors: [
        '#1a1d1b', '#333a35', '#525c55', '#737e76',
        '#98a29a', '#bec6bf', '#e2e5de', '#fafaf5'
      ]
    }
  ];

  // Parse a 16-row ASCII pixel grid into flat hex strings (null = transparent).
  function parseGrid(rows, legend) {
    const h = rows.length;
    const w = rows[0].length;
    const out = new Array(w * h).fill(null);
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < w; x++) {
        const ch = row[x];
        out[y * w + x] = legend[ch] || null;
      }
    }
    return out;
  }

  const L = {
    '.': null,
    'K': '#2c382f', // dark moss outline
    'D': '#345747', // deep green shade
    'G': '#6c9a7c', // body mid green
    'M': '#9cc4a2', // body light green
    'P': '#d7e6cf', // sprout tip highlight
    'W': '#fffef9', // sparkle / eye shine
    'S': '#8a7965', // soft warm shadow
    'B': '#dfae99', // rosy blush
    'Y': '#e3c76e'  // floating sparkle
  };

  // Frame 0: Resting & slight breath
  const f0Shadow = parseGrid([
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '....SSSSSSSSSS..',
    '.....SSSSSSSS...',
    '................'
  ], L);

  const f0Body = parseGrid([
    '................',
    '................',
    '.......K..K.....',
    '......KP..MK....',
    '.......KGGK.....',
    '......KKKKKK....',
    '....KKMMMMMMKK..',
    '...KMMGGGGGGMMK.',
    '..KMGGGGGGGGGGMK',
    '..KGGGGGGGGGGGGK',
    '..KGGGGGGGGGGGGK',
    '..KDGGGGGGGGGGDK',
    '...KDDDDDDDDDDK.',
    '....KKKKKKKKKK..',
    '................',
    '................'
  ], L);

  const f0Details = parseGrid([
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '.....W..........',
    '....W..K....K...',
    '.......K....K...',
    '.....BB......BB.',
    '................',
    '................',
    '................',
    '................',
    '................'
  ], L);

  // Frame 1: Squash before hop
  const f1Shadow = parseGrid([
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..SSSSSSSSSSSS..',
    '...SSSSSSSSSS...',
    '................'
  ], L);

  const f1Body = parseGrid([
    '................',
    '................',
    '................',
    '................',
    '......K....K....',
    '.....KP.KK.MK...',
    '......KGGGGK....',
    '...KKKMMMMMMKKK.',
    '..KMMGGGGGGGGMMK',
    '.KMGGGGGGGGGGGGK',
    '.KGGGGGGGGGGGGGK',
    '.KDGGGGGGGGGGGGK',
    '..KDDDDDDDDDDDK.',
    '...KKKKKKKKKKK..',
    '................',
    '................'
  ], L);

  const f1Details = parseGrid([
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '....W...........',
    '......K....K....',
    '....BB......BB..',
    '................',
    '................',
    '................',
    '................',
    '................'
  ], L);

  // Frame 2: Mid-air hop & happy wink + sparkle
  const f2Shadow = parseGrid([
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '.....SSSSSS.....',
    '................',
    '................'
  ], L);

  const f2Body = parseGrid([
    '........K..K....',
    '.......KP..MK...',
    '........KGGK....',
    '......KKKKKK....',
    '....KKMMMMMMKK..',
    '...KMMGGGGGGMMK.',
    '...KGGGGGGGGGGK.',
    '...KGGGGGGGGGGK.',
    '...KGGGGGGGGGGK.',
    '...KDGGGGGGGGDK.',
    '....KDDDDDDDDK..',
    '.....KKKKKKKK...',
    '................',
    '................',
    '................',
    '................'
  ], L);

  const f2Details = parseGrid([
    '................',
    '..Y.............',
    '.YYY............',
    '..Y.............',
    '................',
    '.....W..........',
    '......KK..KK....',
    '.....B..WW..B...',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................'
  ], L);

  // Frame 3: Landing bounce
  const f3Shadow = parseGrid([
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '....SSSSSSSSSS..',
    '.....SSSSSSSS...',
    '................'
  ], L);

  const f3Body = parseGrid([
    '................',
    '................',
    '.....K..K.......',
    '....KP..MK......',
    '.....KGGK.......',
    '......KKKKKK....',
    '....KKMMMMMMKK..',
    '...KMMGGGGGGMMK.',
    '..KMGGGGGGGGGGMK',
    '..KGGGGGGGGGGGGK',
    '..KGGGGGGGGGGGGK',
    '..KDGGGGGGGGGGDK',
    '...KDDDDDDDDDDK.',
    '....KKKKKKKKKK..',
    '................',
    '................'
  ], L);

  const f3Details = parseGrid([
    '................',
    '................',
    '................',
    '..............Y.',
    '.............YYY',
    '..............Y.',
    '................',
    '.....W..........',
    '....W..K....K...',
    '.......K....K...',
    '.....BB......BB.',
    '................',
    '................',
    '................',
    '................',
    '................'
  ], L);

  function createSampleProject() {
    const layers = [
      { id: 'layer-1', name: 'Shadow', visible: true, locked: false, opacity: 35 },
      { id: 'layer-2', name: 'Body', visible: true, locked: false, opacity: 100 },
      { id: 'layer-3', name: 'Details', visible: true, locked: false, opacity: 100 }
    ];
    const frames = [
      { id: 'frame-1', data: { 'layer-1': f0Shadow.slice(), 'layer-2': f0Body.slice(), 'layer-3': f0Details.slice() } },
      { id: 'frame-2', data: { 'layer-1': f1Shadow.slice(), 'layer-2': f1Body.slice(), 'layer-3': f1Details.slice() } },
      { id: 'frame-3', data: { 'layer-1': f2Shadow.slice(), 'layer-2': f2Body.slice(), 'layer-3': f2Details.slice() } },
      { id: 'frame-4', data: { 'layer-1': f3Shadow.slice(), 'layer-2': f3Body.slice(), 'layer-3': f3Details.slice() } }
    ];
    return {
      schemaVersion: 1,
      size: 16,
      fps: 6,
      paletteId: 'muji',
      palette: PRESET_PALETTES[0].colors.slice(),
      paletteLocked: false,
      layers,
      frames,
      activeLayerId: 'layer-2',
      activeFrameIndex: 0
    };
  }

  root.PixelSamples = { PRESET_PALETTES, createSampleProject };
  if (typeof module !== 'undefined' && module.exports) module.exports = { PRESET_PALETTES, createSampleProject };
})(typeof globalThis !== 'undefined' ? globalThis : this);
