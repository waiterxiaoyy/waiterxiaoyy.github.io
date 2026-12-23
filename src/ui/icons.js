// Bespoke multi-tone game SVG icons — ZERO Unicode emojis anywhere!

const wrap = (body, vb = '0 0 32 32') =>
  `<svg class="g-ico" viewBox="${vb}" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`

export const ICONS = {
  coin: wrap(`
    <circle cx="16" cy="16" r="13.5" fill="url(#cg1)" stroke="#8a5210" stroke-width="2"/>
    <circle cx="16" cy="16" r="9.5" fill="none" stroke="#fff0a6" stroke-width="1.6" stroke-opacity="0.75"/>
    <path d="M16 9.5L18.1 13.7L22.5 14.3L19.2 17.4L20 21.8L16 19.7L12 21.8L12.8 17.4L9.5 14.3L13.9 13.7L16 9.5Z" fill="#fff6c7" stroke="#995b12" stroke-width="1.1" stroke-linejoin="round"/>
    <defs>
      <linearGradient id="cg1" x1="4" y1="3" x2="28" y2="29" gradientUnits="userSpaceOnUse">
        <stop stop-color="#ffe97d"/><stop offset="0.55" stop-color="#f2b22c"/><stop offset="1" stop-color="#c47412"/>
      </linearGradient>
    </defs>
  `),

  pickaxe: wrap(`
    <path d="M7.5 24.5L19.5 12.5" stroke="#5c3518" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M7.5 24.5L19.5 12.5" stroke="#a66832" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M11 7.2C16.2 5.4 22.8 7.5 26 13.8C24.2 14.3 22 14.2 19.7 13C17.4 11.7 15.2 11.2 12.4 11.8L11 7.2Z" fill="#ffe075" stroke="#7d4a0c" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M21 12.6L26 13.8C25.2 17.2 23.6 19.5 21.2 21.4L19.2 16.2L21 12.6Z" fill="#63f2d6" stroke="#156b5d" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="19.5" cy="12.5" r="2.7" fill="#fff1a6" stroke="#7d4a0c" stroke-width="1.5"/>
  `),

  chest: wrap(`
    <rect x="4.5" y="13" width="23" height="13.5" rx="3" fill="#9c5b28" stroke="#4f290e" stroke-width="2"/>
    <path d="M4.5 13C4.5 8.8 7.8 6 12 6H20C24.2 6 27.5 8.8 27.5 13H4.5Z" fill="#c77d38" stroke="#4f290e" stroke-width="2"/>
    <rect x="4.5" y="12" width="23" height="3.2" fill="#f7c84d" stroke="#6e420b" stroke-width="1.2"/>
    <rect x="13.2" y="11" width="5.6" height="6.8" rx="1.5" fill="#ffe67d" stroke="#6e420b" stroke-width="1.5"/>
    <circle cx="16" cy="14.5" r="1.1" fill="#5e3408"/>
  `),

  orrery: wrap(`
    <circle cx="16" cy="16" r="11.5" stroke="#f5c654" stroke-width="2.2" fill="#232c4f" fill-opacity="0.72"/>
    <ellipse cx="16" cy="16" rx="11.5" ry="4.8" transform="rotate(-32 16 16)" stroke="#7ce8ff" stroke-width="1.7"/>
    <ellipse cx="16" cy="16" rx="11.5" ry="4.8" transform="rotate(32 16 16)" stroke="#ffd666" stroke-width="1.7"/>
    <path d="M16 10.2L17.8 14.2L21.8 16L17.8 17.8L16 21.8L14.2 17.8L10.2 16L14.2 14.2L16 10.2Z" fill="#fff0a6" stroke="#8f5b10" stroke-width="1.2"/>
  `),

  compass: wrap(`
    <circle cx="16" cy="16" r="12" fill="#3a291e" stroke="#f2be52" stroke-width="2.2"/>
    <circle cx="16" cy="16" r="8.5" fill="#f7ebd0" stroke="#a67432" stroke-width="1.2"/>
    <path d="M16 8.5L19 16L16 17.5L13 16L16 8.5Z" fill="#e0463c"/>
    <path d="M16 23.5L13 16L16 14.5L19 16L16 23.5Z" fill="#2f6ea8"/>
    <circle cx="16" cy="16" r="1.8" fill="#f5c852" stroke="#4f3114" stroke-width="1"/>
  `),

  hourglass: wrap(`
    <path d="M8.5 5.5H23.5M8.5 26.5H23.5" stroke="#f5c654" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M10.5 6.5H21.5L17.6 14.8C17.1 15.6 17.1 16.4 17.6 17.2L21.5 25.5H10.5L14.4 17.2C14.9 16.4 14.9 15.6 14.4 14.8L10.5 6.5Z" fill="#2b211a" stroke="#f5c654" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M12.6 9H19.4L16 14.5L12.6 9Z" fill="#ffda6b"/>
    <path d="M12.4 23.8H19.6L16 18.8L12.4 23.8Z" fill="#f2a93b"/>
  `),

  soundOn: wrap(`
    <path d="M6.5 12.5H11.2L17.2 7.5V24.5L11.2 19.5H6.5V12.5Z" fill="#ffe699" stroke="#5e3711" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M20.8 11.8C22.4 13.4 22.4 18.6 20.8 20.2" stroke="#ffe699" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M24.2 8.8C27.2 12 27.2 20 24.2 23.2" stroke="#ffe699" stroke-width="2.2" stroke-linecap="round"/>
  `),

  soundOff: wrap(`
    <path d="M6.5 12.5H11.2L17.2 7.5V24.5L11.2 19.5H6.5V12.5Z" fill="#bba98f" stroke="#4f3724" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M20.5 12.5L26.5 18.5M26.5 12.5L20.5 18.5" stroke="#ff7c6b" stroke-width="2.4" stroke-linecap="round"/>
  `),

  gear: wrap(`
    <path d="M16 11.2A4.8 4.8 0 1 0 16 20.8A4.8 4.8 0 1 0 16 11.2Z" stroke="#5e3711" stroke-width="1.8" fill="#ffe699"/>
    <path d="M14.2 4.5H17.8L18.5 7.4C19.4 7.7 20.2 8.1 20.9 8.7L23.7 7.7L25.5 10.8L23.3 12.8C23.5 13.7 23.6 14.7 23.6 16C23.6 17.3 23.5 18.3 23.3 19.2L25.5 21.2L23.7 24.3L20.9 23.3C20.2 23.9 19.4 24.3 18.5 24.6L17.8 27.5H14.2L13.5 24.6C12.6 24.3 11.8 23.9 11.1 23.3L8.3 24.3L6.5 21.2L8.7 19.2C8.5 18.3 8.4 17.3 8.4 16C8.4 14.7 8.5 13.7 8.7 12.8L6.5 10.8L8.3 7.7L11.1 8.7C11.8 8.1 12.6 7.7 13.5 7.4L14.2 4.5Z" fill="#ffe394" stroke="#5e3711" stroke-width="1.7" stroke-linejoin="round"/>
    <circle cx="16" cy="16" r="3.6" fill="#6b4118"/>
  `),

  playAd: wrap(`
    <rect x="4" y="7" width="24" height="18" rx="4.5" fill="#fff2cc" stroke="#6b3e0d" stroke-width="2"/>
    <path d="M13.5 11.6L21 16L13.5 20.4V11.6Z" fill="#d95f18" stroke="#6b2709" stroke-width="1.3" stroke-linejoin="round"/>
  `),

  star: wrap(`
    <path d="M16 4.5L19.4 11.6L27.2 12.6L21.5 18L22.9 25.8L16 22L9.1 25.8L10.5 18L4.8 12.6L12.6 11.6L16 4.5Z" fill="#ffd94d" stroke="#8f550d" stroke-width="1.7" stroke-linejoin="round"/>
  `),

  starEmpty: wrap(`
    <path d="M16 4.5L19.4 11.6L27.2 12.6L21.5 18L22.9 25.8L16 22L9.1 25.8L10.5 18L4.8 12.6L12.6 11.6L16 4.5Z" fill="#c9b79c" fill-opacity="0.35" stroke="#8a7459" stroke-width="1.6" stroke-linejoin="round"/>
  `),

  lock: wrap(`
    <path d="M10.5 14V10.8C10.5 7.8 12.9 5.5 16 5.5C19.1 5.5 21.5 7.8 21.5 10.8V14" stroke="#8a7459" stroke-width="2.6" stroke-linecap="round"/>
    <rect x="7.5" y="13.5" width="17" height="13" rx="3" fill="#a89275" stroke="#52402b" stroke-width="2"/>
    <circle cx="16" cy="19.5" r="2" fill="#3d2c1b"/>
  `),

  crown: wrap(`
    <path d="M5.5 22.5L4 10.5L11.2 15.2L16 7.2L20.8 15.2L28 10.5L26.5 22.5H5.5Z" fill="#ffd952" stroke="#7a450b" stroke-width="1.9" stroke-linejoin="round"/>
    <rect x="6" y="22.5" width="20" height="3.2" rx="1.2" fill="#e69e28" stroke="#7a450b" stroke-width="1.4"/>
    <circle cx="16" cy="17.5" r="2" fill="#e63e4f"/>
  `),

  sparkle: wrap(`
    <path d="M16 3.5L19 13L28.5 16L19 19L16 28.5L13 19L3.5 16L13 13L16 3.5Z" fill="#ffe67d" stroke="#8f530d" stroke-width="1.5" stroke-linejoin="round"/>
  `),

  chevronLeft: wrap(`
    <path d="M19.5 7.5L11 16L19.5 24.5" stroke="#fff0c7" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  `),

  chevronRight: wrap(`
    <path d="M12.5 7.5L21 16L12.5 24.5" stroke="#fff0c7" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  `),

  close: wrap(`
    <path d="M9 9L23 23M23 9L9 23" stroke="#543318" stroke-width="3" stroke-linecap="round"/>
  `)
}

export function renderStarsHtml(stars, max = 5) {
  let html = '<span class="star-row">'
  for (let i = 0; i < max; i++) {
    html += i < stars ? ICONS.star : ICONS.starEmpty
  }
  html += '</span>'
  return html
}
