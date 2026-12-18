import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'back'
  | 'book'
  | 'camera'
  | 'chat'
  | 'check'
  | 'close'
  | 'download'
  | 'eraser'
  | 'grid'
  | 'link'
  | 'lock'
  | 'pen'
  | 'plus'
  | 'redo'
  | 'send'
  | 'refresh'
  | 'sparkle'
  | 'sticker'
  | 'sun'
  | 'trash'
  | 'undo'
  | 'users'
  // The phone's own buttons, drawn for the Home Screen steps.
  | 'share'
  | 'dots'
  | 'dotsVertical'
  | 'squarePlus';

// Line icons on a 24 grid. Decorative: the control that holds one carries the label.
export function Icon({
  color = '#141414',
  name,
  size = 24,
  strokeWidth = 2,
}: {
  color?: string;
  name: IconName;
  size?: number;
  strokeWidth?: number;
}) {
  const line = {
    fill: 'none',
    stroke: color,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    strokeWidth,
  };
  return (
    <Svg accessible={false} height={size} viewBox="0 0 24 24" width={size}>
      {name === 'back' ? <Path d="M15 5l-7 7 7 7" {...line} /> : null}
      {name === 'book' ? (
        <>
          <Path d="M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3V4.5z" {...line} />
          <Path d="M9 9h5M9 13h5" {...line} />
        </>
      ) : null}
      {name === 'camera' ? (
        <>
          <Path d="M4 8.5a2 2 0 0 1 2-2h1.6l1.2-2h6.4l1.2 2H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8.5z" {...line} />
          <Circle cx={12} cy={12.5} r={3.4} {...line} />
        </>
      ) : null}
      {name === 'chat' ? (
        <Path d="M5 6.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6l-4 3.5v-3.5H7a2 2 0 0 1-2-2v-8z" {...line} />
      ) : null}
      {name === 'check' ? <Path d="M5 12.5l4.5 4.5L19 7.5" {...line} /> : null}
      {name === 'send' ? <Path d="M12 19V5.5M6.5 11L12 5.5l5.5 5.5" {...line} /> : null}
      {name === 'close' ? <Path d="M6 6l12 12M18 6L6 18" {...line} /> : null}
      {name === 'download' ? (
        <>
          <Path d="M12 4v11M7.5 10.5L12 15l4.5-4.5" {...line} />
          <Path d="M5 19h14" {...line} />
        </>
      ) : null}
      {name === 'grid' ? (
        <>
          <Rect height={6.5} rx={1.5} width={6.5} x={4} y={4} {...line} />
          <Rect height={6.5} rx={1.5} width={6.5} x={13.5} y={4} {...line} />
          <Rect height={6.5} rx={1.5} width={6.5} x={4} y={13.5} {...line} />
          <Rect height={6.5} rx={1.5} width={6.5} x={13.5} y={13.5} {...line} />
        </>
      ) : null}
      {name === 'link' ? (
        <>
          <Path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" {...line} />
          <Path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" {...line} />
        </>
      ) : null}
      {name === 'lock' ? (
        <>
          <Rect height={9} rx={2} width={14} x={5} y={11} {...line} />
          <Path d="M8 11V8a4 4 0 0 1 8 0v3" {...line} />
        </>
      ) : null}
      {name === 'pen' ? (
        <>
          <Path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5 4 20z" {...line} />
          <Path d="M14.5 6l3 3" {...line} />
        </>
      ) : null}
      {name === 'eraser' ? (
        <>
          <Path d="M8.5 19.5L3.8 14.8a1.8 1.8 0 0 1 0-2.6l8.4-8.4a1.8 1.8 0 0 1 2.6 0l5 5a1.8 1.8 0 0 1 0 2.6l-8.4 8.1z" {...line} />
          <Path d="M8.5 19.5H20M7.5 8.5l8 8" {...line} />
        </>
      ) : null}
      {name === 'plus' ? <Path d="M12 5v14M5 12h14" {...line} /> : null}
      {name === 'share' ? (
        <>
          <Path d="M12 3.5v11M8 7.5l4-4 4 4" {...line} />
          <Path d="M8.5 10.5H7a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6.5a2 2 0 0 0-2-2h-1.5" {...line} />
        </>
      ) : null}
      {name === 'dots' ? (
        <>
          <Circle cx={6} cy={12} fill={color} r={1.6} />
          <Circle cx={12} cy={12} fill={color} r={1.6} />
          <Circle cx={18} cy={12} fill={color} r={1.6} />
        </>
      ) : null}
      {name === 'dotsVertical' ? (
        <>
          <Circle cx={12} cy={6} fill={color} r={1.6} />
          <Circle cx={12} cy={12} fill={color} r={1.6} />
          <Circle cx={12} cy={18} fill={color} r={1.6} />
        </>
      ) : null}
      {name === 'squarePlus' ? (
        <>
          <Rect height={15} rx={3} width={15} x={4.5} y={4.5} {...line} />
          <Path d="M12 8.5v7M8.5 12h7" {...line} />
        </>
      ) : null}
      {name === 'redo' ? (
        <>
          <Path d="M19 9H10a5 5 0 0 0 0 10h4" {...line} />
          <Path d="M15 5l4 4-4 4" {...line} />
        </>
      ) : null}
      {name === 'refresh' ? (
        <>
          <Path d="M19 12a7 7 0 1 1-2.1-5" {...line} />
          <Path d="M19 4.5V8h-3.5" {...line} />
        </>
      ) : null}
      {name === 'sparkle' ? (
        <>
          <Path d="M12 4l1.6 4.4L18 10l-4.4 1.6L12 16l-1.6-4.4L6 10l4.4-1.6L12 4z" {...line} />
          <Path d="M18.5 15.5v4M16.5 17.5h4" {...line} />
        </>
      ) : null}
      {name === 'sticker' ? (
        <>
          <Path d="M20 13V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h6l7-7z" {...line} />
          <Path d="M13 20v-4a3 3 0 0 1 3-3h4" {...line} />
        </>
      ) : null}
      {name === 'sun' ? (
        <>
          <Circle cx={12} cy={12} r={4} {...line} />
          <Path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" {...line} />
        </>
      ) : null}
      {name === 'trash' ? (
        <>
          <Path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" {...line} />
          <Path d="M10.5 11v5M13.5 11v5" {...line} />
        </>
      ) : null}
      {name === 'undo' ? (
        <>
          <Path d="M5 9h9a5 5 0 0 1 0 10h-4" {...line} />
          <Path d="M9 5L5 9l4 4" {...line} />
        </>
      ) : null}
      {name === 'users' ? (
        <>
          <Circle cx={9} cy={9} r={3.2} {...line} />
          <Path d="M3.5 19a5.5 5.5 0 0 1 11 0" {...line} />
          <Path d="M16 6.2a3.2 3.2 0 0 1 0 5.8M17.5 14.2A5.5 5.5 0 0 1 20.5 19" {...line} />
        </>
      ) : null}
    </Svg>
  );
}
