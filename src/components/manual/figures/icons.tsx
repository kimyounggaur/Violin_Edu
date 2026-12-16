// 삽화 속에 쓰는 작은 아이콘(SVG). currentColor 를 쓰므로 부모 <g className="mf-c-…"> 색을 따른다.
export function IconSparkles({ cx, cy, s = 22 }: { cx: number; cy: number; s?: number }) {
  const k = s / 24;
  const star = (x: number, y: number, r: number) => `M ${x} ${y - r} Q ${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q ${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q ${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q ${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z`;
  return (
    <g transform={`translate(${cx - 12 * k} ${cy - 12 * k}) scale(${k})`} fill="currentColor">
      <path d={star(10, 13, 9)} />
      <path d={star(19, 5, 4.2)} />
    </g>
  );
}

export function IconNote({ cx, cy, s = 22 }: { cx: number; cy: number; s?: number }) {
  const k = s / 24;
  return (
    <g transform={`translate(${cx - 12 * k} ${cy - 12 * k}) scale(${k})`} fill="currentColor">
      <ellipse cx={8} cy={18} rx={4.6} ry={3.6} transform="rotate(-20 8 18)" />
      <rect x={11.4} y={3} width={2.2} height={15} rx={1} />
      <path d="M 13.4 3 C 17 4.6 20 6.4 19.6 11 C 18.2 8.6 16.2 8 13.4 8 Z" />
    </g>
  );
}

export function IconCheck({ cx, cy, s = 22 }: { cx: number; cy: number; s?: number }) {
  const k = s / 24;
  return (
    <g transform={`translate(${cx - 12 * k} ${cy - 12 * k}) scale(${k})`} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx={12} cy={12} r={9.5} />
      <path d="M 7.6 12.4 L 10.8 15.4 L 16.6 9" />
    </g>
  );
}

export function IconBook({ cx, cy, s = 22 }: { cx: number; cy: number; s?: number }) {
  const k = s / 24;
  return (
    <g transform={`translate(${cx - 12 * k} ${cy - 12 * k}) scale(${k})`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M 12 6.5 C 9.8 4.8 6.6 4.4 3 5 L 3 18.6 C 6.6 18 9.8 18.4 12 20.2 C 14.2 18.4 17.4 18 21 18.6 L 21 5 C 17.4 4.4 14.2 4.8 12 6.5 Z" />
      <path d="M 12 6.5 L 12 20.2" />
    </g>
  );
}

export function IconSpeaker({ cx, cy, s = 22, waves = 2, muted = false }: { cx: number; cy: number; s?: number; waves?: number; muted?: boolean }) {
  const k = s / 24;
  return (
    <g transform={`translate(${cx - 12 * k} ${cy - 12 * k}) scale(${k})`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M 4 9.6 L 8 9.6 L 13 5.2 L 13 18.8 L 8 14.4 L 4 14.4 Z" fill="currentColor" />
      {!muted && waves >= 1 && <path d="M 16 9 C 17.6 10.6 17.6 13.4 16 15" />}
      {!muted && waves >= 2 && <path d="M 18.6 6.4 C 21.8 9.6 21.8 14.4 18.6 17.6" />}
      {muted && <path d="M 16.5 9.5 L 21.5 14.5 M 21.5 9.5 L 16.5 14.5" />}
    </g>
  );
}

export function IconGear({ cx, cy, s = 22 }: { cx: number; cy: number; s?: number }) {
  const k = s / 24;
  const teeth = Array.from({ length: 8 }, (_, i) => i * 45);
  return (
    <g transform={`translate(${cx - 12 * k} ${cy - 12 * k}) scale(${k})`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      <circle cx={12} cy={12} r={3.6} />
      <circle cx={12} cy={12} r={7} />
      {teeth.map((deg) => (
        <line key={deg} x1={12} y1={2.6} x2={12} y2={5} transform={`rotate(${deg} 12 12)`} />
      ))}
    </g>
  );
}

export function IconBookText({ cx, cy, s = 22 }: { cx: number; cy: number; s?: number }) {
  const k = s / 24;
  return (
    <g transform={`translate(${cx - 12 * k} ${cy - 12 * k}) scale(${k})`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M 4 19.5 L 4 5 C 4 3.9 4.9 3 6 3 L 20 3 L 20 17 L 6 17 C 4.9 17 4 17.9 4 19 C 4 20.1 4.9 21 6 21 L 20 21 L 20 17" />
      <path d="M 9 8 L 15 8 M 9 12 L 15 12" />
    </g>
  );
}

export function IconHand({ cx, cy, s = 22 }: { cx: number; cy: number; s?: number }) {
  const k = s / 24;
  return (
    <g transform={`translate(${cx - 12 * k} ${cy - 12 * k}) scale(${k})`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M 7 12 L 7 5.6 C 7 4.6 8.6 4.6 8.6 5.6 L 8.6 11 L 8.6 4 C 8.6 3 10.2 3 10.2 4 L 10.2 11 L 10.2 4.6 C 10.2 3.6 11.8 3.6 11.8 4.6 L 11.8 11.4 L 11.8 6.6 C 11.8 5.6 13.4 5.6 13.4 6.6 L 13.4 14 L 14.6 12.4 C 15.2 11.4 16.6 12 16.2 13.2 L 14 18.4 C 13.2 20 12 21 10 21 L 9 21 C 7 21 6 19.6 5.2 18 L 3.8 14.6 C 3.4 13.4 4.8 12.8 5.6 13.8 Z" />
    </g>
  );
}
