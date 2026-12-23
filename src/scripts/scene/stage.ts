const MAX_PIXELS = 2_600_000;
const MIN_QUALITY = 0.45;
const SLOW_FRAME = 1 / 45;

export interface World {
  scrolled: number;
  jumpTo: (scrolled: number) => void;
  advance: (delta: number) => void;
}

export interface Renderer {
  resize: (bounds: DOMRect) => void;
  draw: () => void;
}

export type Mount = (canvas: HTMLCanvasElement, section: HTMLElement) => Promise<void>;

export const mountStage = async (
  canvas: HTMLCanvasElement,
  section: HTMLElement,
  world: World,
  createRenderer: (gl: WebGL2RenderingContext) => Promise<Renderer>,
) => {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL2 unavailable');
  let renderer = await createRenderer(gl);
  let frame = 0;
  let previous = 0;
  let visible = true;
  let lost = false;
  let quality = 1;
  let frameTime = 1 / 60;
  let measured = 0;

  const scrolled = () => {
    const { top, height } = section.getBoundingClientRect();
    const distance = height - canvas.clientHeight;
    return distance > 1 ? Math.min(Math.max(-top / distance, 0), 1) : 0;
  };

  const resize = () => {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const ratio = Math.min(devicePixelRatio, 2);
    const budget = Math.min(1, Math.sqrt(MAX_PIXELS / (bounds.width * bounds.height * ratio * ratio)));
    canvas.width = Math.round(bounds.width * ratio * budget * quality);
    canvas.height = Math.round(bounds.height * ratio * budget * quality);
    gl.viewport(0, 0, canvas.width, canvas.height);
    renderer.resize(bounds);
  };

  const adapt = (delta: number) => {
    if (delta > 0.25) return;
    frameTime += (delta - frameTime) * 0.05;
    if (++measured < 90 || frameTime < SLOW_FRAME || quality <= MIN_QUALITY) return;
    quality = Math.max(quality * 0.78, MIN_QUALITY);
    measured = 0;
    frameTime = 1 / 60;
    resize();
  };

  const tick = (now: number) => {
    const delta = previous ? (now - previous) / 1000 : 1 / 60;
    previous = now;
    adapt(delta);
    world.scrolled = scrolled();
    world.advance(Math.min(delta, 0.1));
    renderer.draw();
    frame = requestAnimationFrame(tick);
  };

  const sync = () => {
    cancelAnimationFrame(frame);
    previous = 0;
    if (visible && !lost && !document.hidden) frame = requestAnimationFrame(tick);
  };

  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
    sync();
  }).observe(canvas);
  new ResizeObserver(() => {
    if (lost) return;
    resize();
    renderer.draw();
  }).observe(canvas);

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lost = true;
    delete canvas.dataset.live;
    sync();
  });
  canvas.addEventListener('webglcontextrestored', async () => {
    renderer = await createRenderer(gl);
    lost = false;
    resize();
    canvas.dataset.live = '';
    sync();
  });

  resize();
  world.jumpTo(scrolled());
  renderer.draw();
  canvas.dataset.live = '';
  sync();
};
