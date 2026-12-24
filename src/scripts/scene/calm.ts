type Box = [left: number, top: number, right: number, bottom: number];

const around = (elements: Element[]): Box => {
  const boxes = elements.map((element) => element.getBoundingClientRect());
  return [
    Math.min(...boxes.map(({ left }) => left)),
    Math.min(...boxes.map(({ top }) => top)),
    Math.max(...boxes.map(({ right }) => right)),
    Math.max(...boxes.map(({ bottom }) => bottom)),
  ];
};

// The waves stay calm behind the hero text, the logo and the customer logos.
export const calmShader = `
uniform vec4 uCalm[3];

float distanceTo(vec4 box, vec2 p) {
  vec2 gap = max(box.xy - p, p - box.zw);
  return max(gap.x, gap.y);
}

float calmAt(vec2 p, float strength) {
  float text = 1.0 - smoothstep(0.0, 90.0, distanceTo(uCalm[0], p));
  float logo = 0.8 - 0.8 * smoothstep(0.0, 60.0, distanceTo(uCalm[1], p));
  float customers = 0.8 - 0.8 * smoothstep(0.0, 90.0, distanceTo(uCalm[2], p));
  return max(strength * max(text, customers), logo);
}
`;

export const findCalm = (designWidth: number, designHeight: number) => {
  const areas = ['[data-calm]', 'header a > svg', '[data-customers]'].map((selector) => [...document.querySelectorAll(selector)]);
  const boxes = new Float32Array(12).fill(-9999);
  const measure = ({ left, top, width, height }: { left: number; top: number; width: number; height: number }) => {
    areas.forEach((elements, i) => {
      if (!elements.length) return;
      const [x1, y1, x2, y2] = around(elements);
      const scaleX = designWidth / width;
      const scaleY = designHeight / height;
      boxes.set([(x1 - left) * scaleX, (y1 - top) * scaleY, (x2 - left) * scaleX, (y2 - top) * scaleY], i * 4);
    });
    return boxes;
  };
  return measure;
};
