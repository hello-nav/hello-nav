// Load icons as independent asset URLs. Keeping the binary data outside the
// model chunk lets browsers request, decode, and cache only the images needed
// by the currently rendered cards.
interface IconModule {
  default: string
}

const iconsMap = import.meta.globEager<IconModule>('../public/icons/*.{png,jpg,jpeg,svg,gif,webp}', {
  as: 'url',
})

export function getIconUrl(filename: string) {
  return iconsMap[`../public/icons/${filename}`]?.default || ''
}
