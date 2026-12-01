// Load icons as independent asset URLs. Keeping the binary data outside the
// model chunk lets browsers request, decode, and cache only the images needed
// by the currently rendered cards.
const iconsMap = import.meta.glob<string>('../public/icons/*.{png,jpg,jpeg,svg,gif,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
})

export function getIconUrl(filename: string) {
  return iconsMap[`../public/icons/${filename}`] || ''
}
