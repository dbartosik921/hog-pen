import type { MetadataRoute } from 'next';

// Lets staff install The Hog Pen like an app: Share → Add to Home Screen on iPhone/iPad,
// ⋮ → Install app on Android and in Chrome/Edge on a computer. Opens full screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'The Hog Pen',
    short_name: 'Hog Pen',
    description: 'Arkansas Softball staff dashboards',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#9D2235',
    theme_color: '#9D2235',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
