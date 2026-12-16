import { describe, it, expect, vi, afterEach } from 'vitest';
import { imageOptimisee, srcsetOptimise } from '../utils/imageCloudinary';
import { compresserImage } from '../utils/compresserImage';

const CLOUD = 'https://res.cloudinary.com/demo/image/upload/v1/conakrymarket/boutiques/b1/photo.jpg';

describe('srcsetOptimise', () => {
  it('propose plusieurs largeurs pour une image Cloudinary', () => {
    expect(srcsetOptimise(CLOUD, [300, 600])).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_300/v1/conakrymarket/boutiques/b1/photo.jpg 300w, '
      + 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_600/v1/conakrymarket/boutiques/b1/photo.jpg 600w',
    );
  });

  it('ne touche pas aux autres images ni à une URL déjà transformée', () => {
    expect(srcsetOptimise('https://exemple.test/photo.jpg', [300])).toBeUndefined();
    expect(srcsetOptimise('https://res.cloudinary.com/demo/image/upload/f_auto,w_200/x.jpg', [300])).toBeUndefined();
    expect(srcsetOptimise(null, [300])).toBeUndefined();
  });
});

describe('images Unsplash (boutiques de démonstration)', () => {
  it('demande la bonne largeur au format moderne, en gardant le recadrage', () => {
    const r = new URL(imageOptimisee('https://images.unsplash.com/photo-1?w=1600&q=80&fit=crop', 640));
    expect(r.searchParams.get('w')).toBe('640');
    expect(r.searchParams.get('auto')).toBe('format');
    expect(r.searchParams.get('fit')).toBe('crop');
    expect(srcsetOptimise('https://images.unsplash.com/photo-1?w=800', [300, 600]).split(', ')).toHaveLength(2);
  });
});

describe('compresserImage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('garde le fichier tel quel si le navigateur ne sait pas le lire', async () => {
    vi.stubGlobal('createImageBitmap', undefined);
    const f = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
    expect(await compresserImage(f)).toBe(f);
  });

  it('garde le fichier si la lecture échoue', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('illisible')));
    const f = new File(['x'], 'a.heic', { type: 'image/heic' });
    expect(await compresserImage(f)).toBe(f);
  });

  it('garde une petite image déjà assez légère', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 800, height: 600, close: vi.fn() }));
    const f = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
    expect(await compresserImage(f)).toBe(f);
  });

  it('réduit une grande photo à 1600 px et l\'envoie en JPEG plus léger', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 4000, height: 3000, close: vi.fn() }));
    const canvas = { width: 0, height: 0, getContext: () => ({ drawImage: vi.fn() }), toBlob: (cb, type) => cb(new Blob(['petit'], { type })) };
    const creer = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((t) => (t === 'canvas' ? canvas : creer(t)));
    const f = new File([new Uint8Array(3_000_000)], 'IMG_1234.JPG', { type: 'image/jpeg' });
    const r = await compresserImage(f);
    expect(canvas.width).toBe(1600);
    expect(canvas.height).toBe(1200);
    expect(r.type).toBe('image/jpeg');
    expect(r.name).toBe('IMG_1234.jpg');
    expect(r.size).toBeLessThan(f.size);
    document.createElement.mockRestore();
  });
});
