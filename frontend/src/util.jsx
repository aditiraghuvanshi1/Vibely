export const ago = d => { const s = (Date.now() - new Date(d)) / 1000; return s < 60 ? 'now' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : Math.floor(s / 86400) + 'd'; };
const hue = s => [...s].reduce((a, c) => a + c.charCodeAt(0), 0) * 37 % 360;
export const Col = ({ children }) => <div className="col-feed">{children}</div>;
// Profile photo (src) or a colourful initial; `ring` = 'new' | 'seen' draws a story ring
export function Avatar({ name = '?', size = 40, ring, src }) {
  const a = src ? <img src={src} alt={name} style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flex: 'none' }} />
    : <div style={{ width: size, height: size, borderRadius: '50%', flex: 'none', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: size * .42,
      background: `linear-gradient(135deg, hsl(${hue(name)} 80% 60%), hsl(${(hue(name) + 50) % 360} 80% 52%))` }}>{name[0].toUpperCase()}</div>;
  return ring ? <div style={{ padding: 3, borderRadius: '50%', flex: 'none', background: ring === 'new' ? 'var(--brand)' : '#9ca3af66' }}><div style={{ padding: 2, borderRadius: '50%', background: 'var(--card)' }}>{a}</div></div> : a;
}
// Loading skeletons (shimmering placeholders instead of spinners)
const PostSkel = () => (
  <div className="v-card p-3 mb-3">
    <div className="d-flex gap-2 mb-3"><div className="skel rounded-circle" style={{ width: 38, height: 38 }} /><div className="flex-grow-1"><div className="skel mb-2" style={{ height: 12, width: '30%' }} /><div className="skel" style={{ height: 10, width: '18%' }} /></div></div>
    <div className="skel mb-2" style={{ height: 12, width: '90%' }} /><div className="skel" style={{ height: 220 }} />
  </div>);
export const Skels = ({ n = 3 }) => [...Array(n)].map((_, i) => <PostSkel key={i} />);

const load = (file, onload) => new Promise((res, rej) => {
  const img = new Image();
  img.onerror = () => rej(new Error('Could not read that image'));
  img.onload = () => res(onload(img));
  img.src = URL.createObjectURL(file);
});
export const toImage = file => load(file, img => { const s = Math.min(1, 1080 / img.width), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .8); });
// Square centre-crop, 160px: small enough to ship with every post
export const toAvatar = file => load(file, img => { const s = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = 160; c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 160, 160); return c.toDataURL('image/jpeg', .75); });
export const readMedia = (file, allowVideo) => file.type.startsWith('video/')
  ? new Promise((res, rej) => { if (!allowVideo) return rej(new Error('Videos are for stories')); if (file.size > 6e6) return rej(new Error('Video must be under 6 MB')); const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(file); })
  : toImage(file);
