import type { UiCopy } from './ui-copy'

const palettes = {
  light: {
    bg: '#faf7ef', paper: '#fffcf5', ink: '#223629', muted: '#5b685d', border: '#e0ded1',
    accent: '#b13c26', tint: '#f8e6da', sage: '#e8eedf', hero: '#f3e7c8', heroink: '#293e28',
    pill: '#f6f1e5', solid: '#304a35', 'on-solid': '#fffdf8', 'on-accent': '#fffaf3',
    warning: '#a83d27', 'icon-tile': '#e8eedf', 'preview-bg': '#eae7dc'
  },
  dark: {
    bg: '#202723', paper: '#28312b', ink: '#f4f0e0', muted: '#b4c0b3', border: '#424b41',
    accent: '#ffaf8e', tint: '#51392d', sage: '#384d3d', hero: '#45432e', heroink: '#faf4d9',
    pill: '#333c34', solid: '#426445', 'on-solid': '#fffdf8', 'on-accent': '#371e14',
    warning: '#ffb39b', 'icon-tile': '#e1e6d6', 'preview-bg': '#181d19'
  },
  pepper: {
    bg: '#fdf6ee', paper: '#fffaf5', ink: '#382821', muted: '#66534a', border: '#dbc5b6',
    accent: '#9c382b', tint: '#f5dcd2', sage: '#f5e7d3', hero: '#f3e0d1', heroink: '#482b23',
    pill: '#eed8c8', solid: '#a43b2e', 'on-solid': '#fffaf5', 'on-accent': '#fffaf5',
    warning: '#912d23', 'icon-tile': '#f5e7d3', 'preview-bg': '#eadbd1'
  },
  celadon: {
    bg: '#f1f6f1', paper: '#fcfefb', ink: '#203b32', muted: '#486458', border: '#c1d3c7',
    accent: '#2b6353', tint: '#d5e8dc', sage: '#e0ede4', hero: '#e1ece2', heroink: '#233f35',
    pill: '#d5e4d8', solid: '#2e6656', 'on-solid': '#fafffb', 'on-accent': '#fafffb',
    warning: '#a33b2a', 'icon-tile': '#e0ede4', 'preview-bg': '#dce7df'
  },
  night: {
    bg: '#181e32', paper: '#242c44', ink: '#f6edda', muted: '#c0c5d6', border: '#586481',
    accent: '#f7c681', tint: '#504052', sage: '#303c58', hero: '#282c47', heroink: '#fff1d7',
    pill: '#333953', solid: '#eab778', 'on-solid': '#2b1f2d', 'on-accent': '#2b1f2d',
    warning: '#ffae9e', 'icon-tile': '#dbe3f5', 'preview-bg': '#121726'
  }
}

const themeLabels = {
  system: 'themeSystem', light: 'themeLight', dark: 'themeDark',
  pepper: 'themePepper', celadon: 'themeCeladon', night: 'themeNight'
} as const

type ThemeChoice = keyof typeof themeLabels

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(themeLabels, value)
}

function resolvePalette(choice: ThemeChoice, systemDark: boolean) {
  return choice === 'system' ? (systemDark ? 'dark' : 'light') : choice
}

export function resolveAppearance(choice: unknown, systemDark: boolean) {
  const id = resolvePalette(isThemeChoice(choice) ? choice : 'system', systemDark)
  const palette = palettes[id]
  const dark = id === 'dark' || id === 'night'
  return {
    themeClass: id === 'night' ? 'night dark' : id,
    themeStyle: Object.entries(palette).map(([name, color]) => '--' + name + ':' + color).join(';'),
    dark,
    backgroundColor: palette.bg
  }
}

export function themeOptions(selected: string, systemDark: boolean, copy: UiCopy) {
  return (Object.keys(themeLabels) as ThemeChoice[]).map(key => {
    const palette = palettes[resolvePalette(key, systemDark)]
    return {
      key, label: copy[themeLabels[key]], on: selected === key,
      colors: [palette.hero, palette.solid, palette.accent]
    }
  })
}
