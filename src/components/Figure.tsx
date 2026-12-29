/** The collectable band: one shared body, dressed differently each time. Light comes from the top left. */
import { useId, type ReactNode } from 'react';

type Look = {
  skin: string; top: string; legs: string; shoes: string; guitar: string; plate: string;
  eyes?: 'dots' | 'shades' | 'stars' | 'screen' | 'cat' | 'paint' | 'lash' | 'none'; mouth?: 'smile' | 'flat' | 'grin' | 'none'; brow?: string;
  head?: 'round' | 'box'; hands?: string; ghost?: boolean;
  back?: ReactNode; face?: ReactNode; front?: ReactNode; chest?: ReactNode;
};
const INK = '#12231f';

const LOOKS: Record<string, Look> = {
  patch: {
    skin: '#e9b48a', top: '#2f6f8f', legs: '#26343f', shoes: '#f4efe0', guitar: '#e5402b', plate: '#fbfaf3',
    front: <g><path d="M46 78Q48 26 100 24t54 54Z" fill="#e5402b" /><path d="M112 25q40 8 42 53h-18q2-38-24-53Z" fill="#b92c1c" /><rect x="42" y="70" width="116" height="20" rx="10" fill="#ffb930" /><path d="M58 72v16m16-17v18m16-18v18m16-18v18m16-18v18m16-17v16" stroke="#d98f14" strokeWidth="3" /><circle cx="100" cy="24" r="10" fill="#ffb930" /></g>,
    face: <g fill="#c98358"><circle cx="68" cy="110" r="2.5" /><circle cx="75" cy="114" r="2.5" /><circle cx="132" cy="110" r="2.5" /><circle cx="125" cy="114" r="2.5" /></g>,
    chest: <path d="M72 152q46 14 58 50M78 150q46 14 57 46" stroke={INK} strokeWidth="5" fill="none" />,
  },
  spike: {
    skin: '#f0c9a6', top: '#22262b', legs: '#8f2436', shoes: '#22262b', guitar: '#f4efe0', plate: '#22262b', mouth: 'flat', brow: INK,
    back: <path d="M74 50 66 8l18 22L92-4l12 28L122-4l2 34L142 8l-14 44Z" fill="#35c46f" />,
    front: <path d="M76 48q24-12 48 0l-4 14q-20-8-40 0Z" fill="#239c54" />,
    face: <path d="M140 106q10 0 9 9t-9 7" stroke="#c9d1d6" strokeWidth="3" fill="none" />,
    chest: <g><path d="M100 146l-14 58M100 146l14 58" stroke="#5b646d" strokeWidth="3" /><circle cx="78" cy="160" r="3" fill="#c9d1d6" /><circle cx="124" cy="160" r="3" fill="#c9d1d6" /></g>,
  },
  marlo: {
    skin: '#7a4a2c', top: '#27406e', legs: '#1d2f52', shoes: '#f4efe0', guitar: '#ffb930', plate: '#22262b', eyes: 'shades', mouth: 'grin',
    front: <g><ellipse cx="100" cy="62" rx="70" ry="13" fill="#1b2a49" /><path d="M58 60q0-42 24-38 18 7 36 0 24-4 24 38-42 12-84 0Z" fill="#27406e" /><path d="M118 22q24-4 24 38-10 4-22 6 8-28-2-44Z" fill="#1b2a49" /><path d="M58 50q42 14 84 0v10q-42 13-84 0Z" fill="#e5402b" /></g>,
    chest: <g><path d="M88 146l12 14 12-14 2 58h-28Z" fill="#fbfaf3" /><path d="M96 156h8l4 34-8 10-8-10Z" fill="#e5402b" /></g>,
  },
  brine: {
    skin: '#e3a27c', top: '#fbfaf3', legs: '#27406e', shoes: '#22262b', guitar: '#2aa198', plate: '#ffb930',
    front: <g><path d="M46 70Q44 30 100 28t54 42Z" fill="#fbfaf3" /><path d="M116 30q38 6 38 40h-18q0-30-20-40Z" fill="#d7dccf" /><path d="M44 66q56-16 112 0v14q-56-14-112 0Z" fill="#27406e" /><path d="M60 80q40-12 80 0 0 10-40 9T60 80Z" fill="#16233f" /><circle cx="100" cy="54" r="9" fill="#ffb930" /></g>,
    face: <path d="M50 100q2 46 50 46t50-46q-10 14-24 12-26-8-52 0-14 2-24-12Z" fill="#f1ede0" />, mouth: 'none',
    chest: <path d="M69 160h62M68 174h65M66 188h68" stroke="#27406e" strokeWidth="6" />,
  },
  wren: {
    skin: '#c98f63', top: '#d9772b', legs: '#6a4a86', shoes: '#7a4a2c', guitar: '#a8622f', plate: '#ffe2a8', eyes: 'lash',
    back: <g fill="#5d2f1c"><path d="M46 92Q40 30 100 30t54 62l-8 30H54Z" /><rect x="34" y="100" width="22" height="66" rx="11" /><rect x="144" y="100" width="22" height="66" rx="11" /><path d="M34 118h22M34 136h22M144 118h22M144 136h22" stroke="#3f1e10" strokeWidth="4" /><rect x="34" y="152" width="22" height="8" fill="#ffb930" /><rect x="144" y="152" width="22" height="8" fill="#ffb930" /></g>,
    front: <g><path d="M50 86Q48 36 100 34t50 52Q132 60 100 58T50 86Z" fill="#74402a" /><g transform="translate(136 50)"><g fill="#fbfaf3">{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-10" rx="6.5" ry="9" transform={`rotate(${a})`} />)}</g><circle r="6" fill="#ffb930" /></g></g>,
    chest: <path d="M66 180l11 9 11-9 12 9 12-9 11 9 11-9" stroke="#ffe2a8" strokeWidth="5" fill="none" />,
  },
  baron: {
    skin: '#f3d3bb', top: '#a32638', legs: '#f4efe0', shoes: '#22262b', guitar: '#7a4a2c', plate: '#f4efe0', brow: '#cfd3cc', mouth: 'flat',
    back: <g fill="#e6e8df"><rect x="28" y="66" width="144" height="26" rx="13" /><rect x="26" y="90" width="148" height="26" rx="13" /><rect x="30" y="114" width="140" height="26" rx="13" /></g>,
    front: <g><path d="M46 82Q42 24 100 22t54 60q-20-26-54-26T46 82Z" fill="#fbfaf3" /><path d="M116 24q42 8 38 58-8-10-18-16 0-28-20-42Z" fill="#d9dcd1" /><path d="M64 44q36-20 72 0M58 60q42-22 84 0" stroke="#d9dcd1" strokeWidth="4" fill="none" /></g>,
    chest: <g><path d="M86 146h28l6 14-8 6 6 12-18 12-18-12 6-12-8-6Z" fill="#fbfaf3" /><path d="M72 162v38M128 162v38" stroke="#ffb930" strokeWidth="4" strokeDasharray="1 9" strokeLinecap="round" /></g>,
  },
  frost: {
    skin: '#8fc7e8', top: '#f7fafa', legs: '#e6eef0', shoes: '#c4d8de', guitar: '#41a8ff', plate: '#f7fafa', hands: '#f7fafa', mouth: 'grin',
    back: <g><path d="M58 46Q34 40 34 14q18 6 40 22ZM142 46q24-6 24-32-18 6-40 22Z" fill="#d6b98a" /><path d="M38 90l-6-14 14-2-4-16 16 2 2-18 16 8 8-16 16 10 16-10 8 16 16-8 2 18 16-2-4 16 14 2-6 14 8 14-12 6 6 14-14 4H56l-14-4 6-14-12-6Z" fill="#f7fafa" /></g>,
    front: <path d="M60 78l6-26 12 10 10-16 12 12 12-12 10 16 12-10 6 26q-40-14-80 0Z" fill="#fff" />,
  },
  dot: {
    skin: '#b9c4c8', top: '#e5402b', legs: '#7d8b91', shoes: '#4e5a60', guitar: '#12231f', plate: '#3ecb7c', hands: '#7d8b91', head: 'box', eyes: 'screen', mouth: 'none',
    back: <g><path d="M100 40V14" stroke="#7d8b91" strokeWidth="6" /><circle cx="100" cy="12" r="9" fill="#ffb930" /><rect x="34" y="78" width="132" height="28" rx="8" fill="#7d8b91" /></g>,
    chest: <g><rect x="80" y="156" width="40" height="24" rx="5" fill={INK} /><circle cx="90" cy="168" r="4" fill="#3ecb7c" /><circle cx="101" cy="168" r="4" fill="#ffb930" /><circle cx="112" cy="168" r="4" fill="#41a8ff" /></g>,
  },
  grim: {
    skin: '#f2f2ec', top: '#1c1c20', legs: '#1c1c20', shoes: '#3a3a42', guitar: '#8f1d2c', plate: '#1c1c20', eyes: 'paint', mouth: 'none',
    back: <path d="M44 84Q40 28 100 28t56 56l8 92q-24 8-34-6H70q-10 14-34 6Z" fill="#1c1c20" />,
    front: <path d="M47 104Q40 32 100 32t53 72q-14-38-53-46-39 8-53 46Z" fill="#2c2c33" />,
    chest: <g stroke="#9aa3a8" strokeWidth="4" fill="none"><path d="M78 152l10 16 12-10 12 10 10-16" /><path d="M100 160v16m-7-8h14" /></g>,
  },
  nova: {
    skin: '#d59a6c', top: '#f7fafa', legs: '#f7fafa', shoes: '#e5402b', guitar: '#ff9440', plate: '#27406e', hands: '#e5402b',
    back: <circle cx="100" cy="86" r="68" fill="#dfe7e8" />,
    front: <g><path d="M56 70Q58 36 100 36t44 34q-12-12-44-12T56 70Z" fill="#3a2418" /><circle cx="100" cy="88" r="58" fill="#a8dcf0" opacity=".28" /><path d="M56 74q10-34 42-40" stroke="#fff" strokeWidth="8" strokeLinecap="round" fill="none" opacity=".8" /><rect x="56" y="136" width="88" height="14" rx="7" fill="#e5402b" /></g>,
    chest: <g><rect x="84" y="158" width="32" height="20" rx="4" fill="#27406e" /><path d="M90 168h20" stroke="#ffb930" strokeWidth="4" /></g>,
  },
  midnight: {
    skin: '#262b3d', top: '#262b3d', legs: '#262b3d', shoes: '#f4efe0', guitar: '#b678f2', plate: '#fbfaf3', eyes: 'cat', mouth: 'none',
    back: <g><path d="M136 206q48 8 44-34" stroke="#262b3d" strokeWidth="13" strokeLinecap="round" fill="none" /><path d="M52 66 50 14l40 28ZM148 66l2-52-40 28Z" fill="#262b3d" /><path d="M60 50 58 28l18 14ZM140 50l2-22-18 14Z" fill="#e59aa8" /></g>,
    face: <g><path d="M94 104h12l-6 7Z" fill="#e59aa8" /><path d="M100 111q-2 9-11 8m11-8q2 9 11 8" stroke="#e8e6dc" strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M66 108 40 102m26 14-26 4m94-12 26-6m-26 14 26 4" stroke="#e8e6dc" strokeWidth="2.5" strokeLinecap="round" /></g>,
    chest: <g><path d="M72 152q28 14 56 0v9q-28 13-56 0Z" fill="#e5402b" /><circle cx="100" cy="168" r="7" fill="#ffb930" /></g>,
  },
  disco: {
    skin: '#8d5a36', top: '#c8327a', legs: '#c8327a', shoes: '#f4efe0', guitar: '#ffd23f', plate: '#c8327a', eyes: 'stars', mouth: 'grin',
    back: <g><circle cx="100" cy="74" r="76" fill="#2e1a12" /><path d="M128 4q56 22 48 78-6 36-34 54 24-74-14-132Z" fill="#1c0f0a" /></g>,
    front: <path d="M52 78Q56 34 100 34t48 44Q124 56 100 56T52 78Z" fill="#2e1a12" />,
    chest: <g><path d="M82 146l18 40 18-40Z" fill="#8d5a36" /><circle cx="100" cy="176" r="6" fill="#ffd23f" /><g fill="#f58ab8">{[[74, 168], [80, 190], [126, 166], [122, 188], [70, 196]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3" />)}</g></g>,
  },
  goldie: {
    skin: '#f2bb3a', top: '#e3a320', legs: '#d18f12', shoes: '#b87908', guitar: '#fff0b8', plate: '#d18f12', hands: '#f2bb3a', eyes: 'shades', mouth: 'grin',
    front: <g><path d="M48 80Q38 30 82 22q50-20 72 14 10 22-6 44-6-22-30-24-44 0-70 24Z" fill="#ffd767" /><path d="M120 16q40 4 38 34-2 18-10 30-6-22-26-24 14-18-2-40Z" fill="#d99a18" /></g>,
    chest: <path d="M100 158l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1Z" fill="#fff0b8" />,
  },
  duck: {
    skin: '#ffd23f', top: '#ffd23f', legs: '#ff9440', shoes: '#ff9440', guitar: '#41a8ff', plate: '#fbfaf3', mouth: 'none',
    back: <path d="M92 40Q80 10 104 8q-6 12 6 16 14-8 20 2-16 2-18 18Z" fill="#ffd23f" />,
    face: <g><path d="M64 106q36-20 72 0 4 14-36 16-40-2-36-16Z" fill="#ff9440" /><path d="M66 110q34 12 68 0" stroke="#d9691a" strokeWidth="4" fill="none" /></g>,
    chest: <g fill="#e5402b"><path d="M100 156 80 146v22ZM100 156l20-10v22Z" /><circle cx="100" cy="156" r="5" fill="#b92c1c" /></g>,
  },
  boo: {
    skin: '#f4f6f2', top: '#f4f6f2', legs: '#f4f6f2', shoes: '#f4f6f2', guitar: '#3ecb7c', plate: '#fbfaf3', ghost: true, hands: '#fff', mouth: 'none',
    face: <g><ellipse cx="100" cy="116" rx="8" ry="11" fill={INK} /><g fill="#f4b6b6"><circle cx="66" cy="110" r="7" /><circle cx="134" cy="110" r="7" /></g></g>,
  },
  king: {
    skin: '#a8683f', top: '#5a3b8c', legs: '#432b6b', shoes: '#ffb930', guitar: '#fbfaf3', plate: '#ffb930',
    back: <path d="M62 146q-26 40-22 96h120q4-56-22-96Z" fill="#c22a2a" />,
    front: <g><path d="M48 70 42 18l28 24L100 8l30 34 28-24-6 52Q100 54 48 70Z" fill="#ffb930" /><path d="M124 36l6 6 28-24-6 52-20-5Z" fill="#dc9414" /><circle cx="100" cy="46" r="7" fill="#e5402b" /><circle cx="70" cy="54" r="5" fill="#41a8ff" /><circle cx="130" cy="54" r="5" fill="#41a8ff" /></g>,
    face: <path d="M52 98q-2 48 48 50 50-2 48-50-10 20-26 16-22-10-44 0-16 4-26-16Z" fill="#3a2113" />, mouth: 'none',
    chest: <g><path d="M64 148q36 16 72 0l4 16q-40 16-80 0Z" fill="#fbfaf3" /><path d="M72 158v6m18-2v7m20-7v7m18-11v6" stroke={INK} strokeWidth="4" strokeLinecap="round" /></g>,
  },
};

function Eyes({ kind = 'dots', brow }: { kind?: Look['eyes']; brow?: string }) {
  const both = (f: (x: number, k: number) => ReactNode) => <>{f(78, 0)}{f(122, 1)}</>;
  return <g>
    {kind === 'dots' && both((x, k) => <g key={k}><ellipse cx={x} cy="96" rx="7" ry="9" fill={INK} /><circle cx={x - 2.5} cy="92" r="2.6" fill="#fff" /></g>)}
    {kind === 'lash' && both((x, k) => <path key={k} d={`M${x - 9} 95q9 10 18 0m-18 0-4-3m22 3 4-3`} stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />)}
    {kind === 'shades' && <g><path d="M56 88h88l-2 12q-4 14-20 12-14-2-17-15h-10q-3 13-17 15-16 2-20-12Z" fill="#12161c" /><path d="M64 92h14l-6 12Zm46 0h14l-6 12Z" fill="#fff" opacity=".35" /></g>}
    {kind === 'stars' && both((x, k) => <path key={k} transform={`translate(${x} 97)`} d="M0-20 6-7 20-6 9 4l4 14L0 10l-13 8 4-14-11-10 14-1Z" fill="#ffd23f" stroke="#fff6cf" strokeWidth="2" />)}
    {kind === 'screen' && <g><rect x="60" y="74" width="80" height="44" rx="10" fill={INK} /><path d="M74 100q6-12 12 0m28 0q6-12 12 0" stroke="#3ecb7c" strokeWidth="5" fill="none" strokeLinecap="round" /></g>}
    {kind === 'cat' && both((x, k) => <g key={k}><ellipse cx={x} cy="92" rx="11" ry="12" fill="#ffd23f" /><ellipse cx={x} cy="92" rx="3" ry="10" fill={INK} /></g>)}
    {kind === 'paint' && <g>{both((x, k) => <g key={k}><path d={`M${x - 14} 92q14-20 28 0l-8 10-6 22-6-22Z`} fill="#1c1c20" /><circle cx={x} cy="94" r="4" fill="#fff" /></g>)}<path d="M84 124h32M90 119v10m10-10v10m10-10v10" stroke="#1c1c20" strokeWidth="3" strokeLinecap="round" /></g>}
    {brow && <path d="M66 82l20 4m48-4-20 4" stroke={brow} strokeWidth="6" strokeLinecap="round" />}
  </g>;
}

export function Figure({ id, bob, playing, locked, title }: { id: string; bob?: number; playing?: boolean; locked?: boolean; title?: string }) {
  const L = LOOKS[id] ?? LOOKS.patch;
  const uid = useId().replace(/:/g, '');
  const headShape = L.head === 'box' ? <rect x="50" y="42" width="100" height="96" rx="16" /> : <rect x="50" y="40" width="100" height="100" rx="46" />;
  const torso = L.ghost ? <path d="M62 120q38-20 76 0l12 112q-10 12-20 0-10 12-20 0-10 12-20 0-10 12-20 0-10 12-20 0Z" /> : <path d="M66 156Q70 130 100 130t34 26l3 48q-37 12-74 0Z" />;
  return (
    <svg viewBox="0 -8 200 276" className={`figure${playing ? ' playing' : ''}${locked ? ' locked' : ''}`} style={bob ? ({ '--beat': `${bob}s` } as React.CSSProperties) : undefined} role="img" aria-label={title ?? id}>
      <clipPath id={`h${uid}`}>{headShape}</clipPath>
      <clipPath id={`t${uid}`}>{torso}</clipPath>
      <ellipse cx="104" cy="254" rx="70" ry="10" fill="#000" opacity=".22" />
      <path d="M40 244v6q0 14 60 14t60-14v-6Z" fill="#0e1b18" /><ellipse cx="100" cy="244" rx="60" ry="12" fill="#2b4640" />
      <g className="f-body">
        {!L.ghost && <g>
          <rect x="76" y="194" width="21" height="44" rx="8" fill={L.legs} /><rect x="104" y="194" width="21" height="44" rx="8" fill={L.legs} />
          <path d="M112 200h13v38h-13Z" fill="#000" opacity=".16" />
          <path d="M68 246q0-16 16-16h14v16ZM104 246v-16h14q16 0 16 16Z" fill={L.shoes} />
        </g>}
        <g className="f-head">{L.back}</g>
        <g fill={L.top}>{torso}</g>
        <g clipPath={`url(#t${uid})`}>{L.chest}<path d="M118 130h40v110h-34q8-60-6-110Z" fill="#000" opacity=".16" /></g>
        <g className="f-head">
          <g fill={L.skin}>{headShape}</g>
          <g clipPath={`url(#h${uid})`}><path d="M128 36h30v110H96q46-22 32-110Z" fill="#000" opacity=".1" /></g>
          <Eyes kind={L.eyes} brow={L.brow} />
          {L.mouth !== 'none' && (L.mouth === 'grin' ? <path d="M84 114q16 6 32 0-2 16-16 16t-16-16Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" /> : <path d={L.mouth === 'flat' ? 'M88 120q12-3 24 0' : 'M86 114q14 12 28 0'} stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />)}
          {L.face}{L.front}
          <path d="M62 66q8-14 22-19" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" opacity={L.front ? 0 : 0.5} />
        </g>
        <path d="M130 160q20 2 26 8" stroke={L.top} strokeWidth="17" strokeLinecap="round" fill="none" />
        <g transform="rotate(-17 100 190)">
          <rect x="108" y="184" width="78" height="10" rx="2" fill="#6b4226" /><path d="M118 184v10m10-10v10m10-10v10m10-10v10m10-10v10m10-10v10" stroke="#e8d9b8" strokeWidth="1.5" />
          <path d="M184 180l20-5 5 7-5 14-20-1Z" fill={L.guitar} />
          <path d="M52 190q-4-26 20-24 10 1 14 7 6 4 14 0 8-7 18-2 8 8-2 17-3 4 1 9 6 12-6 17-10 2-16-4-6-3-12 1-22 12-29-6Z" fill={L.guitar} />
          <path d="M54 200q6 18 28 11 6-4 12-1 8 6 17 4 11-6 5-17-20 12-62 3Z" fill="#000" opacity=".18" />
          <path d="M80 180q14-4 30 2l-2 16q-14 4-26-2Z" fill={L.plate} /><path d="M88 182v14m10-14v14" stroke={INK} strokeWidth="4" /><rect x="68" y="182" width="5" height="14" rx="2" fill={INK} />
        </g>
        <circle cx="158" cy="170" r="10.5" fill={L.hands ?? L.skin} />
        <g className="f-arm"><path d="M70 160q-20 16-6 30l22 4" stroke={L.top} strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" fill="none" /><path d="M58 182q2 6 6 9l20 4" stroke="#000" strokeWidth="6" opacity=".12" fill="none" strokeLinecap="round" /><circle cx="90" cy="195" r="10.5" fill={L.hands ?? L.skin} /></g>
      </g>
    </svg>
  );
}
