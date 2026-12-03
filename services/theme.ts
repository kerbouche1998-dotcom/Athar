function luminance(hex: string): number { const components = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return components[0] * 0.2126 + components[1] * 0.7152 + components[2] * 0.0722; }
export function validAccent(hex: string): boolean { return /^#[0-9a-f]{6}$/i.test(hex) && 1.05 / (luminance(hex) + 0.05) >= 4.5; }
export function darkAccent(hex: string): string { return '#' + [1,3,5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.5 + 255 * 0.5).toString(16).padStart(2,'0')).join(''); }
