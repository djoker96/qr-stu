import type { QrDesign } from "@qr/qr-core";
import { contrastText } from "@/lib/qr-renderer";
import { cn } from "@/lib/utils";

/**
 * Swatch xem trước cho bước Thiết kế. Hình học ở đây mô phỏng đúng những gì
 * renderer thật vẽ ra (xem frameExtension trong lib/qr-renderer) và luôn dùng
 * màu người dùng đang chọn, nên swatch = bản thu nhỏ của file xuất ra.
 */

type DotStyle = NonNullable<QrDesign["dots"]>;
type CornerSquare = NonNullable<QrDesign["cornerSquare"]>;
type CornerDot = NonNullable<QrDesign["cornerDot"]>;
type FrameStyle = NonNullable<QrDesign["frame"]>;

const PATTERN_MODULES = [
  [1, 1, 0, 1, 0],
  [1, 0, 1, 1, 1],
  [0, 1, 1, 0, 1],
  [1, 1, 0, 1, 1],
  [0, 1, 1, 1, 0],
];

/** Classy là hình lá: hai góc đối diện bo tròn, hai góc còn lại vuông. */
function leafPath(x: number, y: number, radius: number): string {
  return [
    `M${x + radius} ${y}`,
    `H${x + 1}`,
    `V${y + 1 - radius}`,
    `A${radius} ${radius} 0 0 1 ${x + 1 - radius} ${y + 1}`,
    `H${x}`,
    `V${y + radius}`,
    `A${radius} ${radius} 0 0 1 ${x + radius} ${y}`,
    "Z",
  ].join("");
}

function moduleShape(style: DotStyle, x: number, y: number, fill: string) {
  const key = `${x}-${y}`;
  if (style === "dots")
    return <circle key={key} cx={x + 0.5} cy={y + 0.5} r={0.46} fill={fill} />;
  if (style === "classy")
    return <path key={key} d={leafPath(x, y, 0.5)} fill={fill} />;
  if (style === "classy-rounded")
    return <path key={key} d={leafPath(x, y, 0.32)} fill={fill} />;
  const radius =
    style === "rounded" ? 0.22 : style === "extra-rounded" ? 0.45 : 0;
  return (
    <rect
      key={key}
      x={x}
      y={y}
      width={1}
      height={1}
      rx={radius}
      fill={fill}
    />
  );
}

function modules(style: DotStyle, fill: string) {
  return PATTERN_MODULES.flatMap((row, y) =>
    row.map((on, x) => (on ? moduleShape(style, x, y, fill) : null)),
  );
}

export function DotsSwatch({
  style,
  foreground,
  background,
  className,
}: {
  style: DotStyle;
  foreground: string;
  background: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="-0.5 -0.5 6 6"
      aria-hidden
      className={cn("size-9 shrink-0 rounded-[5px]", className)}
      style={{ background }}
    >
      {modules(style, foreground)}
    </svg>
  );
}

export function EyeSwatch({
  cornerSquare,
  cornerDot,
  foreground,
  background,
  className,
}: {
  cornerSquare: CornerSquare;
  cornerDot: CornerDot;
  foreground: string;
  background: string;
  className?: string;
}) {
  const outerRadius =
    cornerSquare === "dot" ? 3.5 : cornerSquare === "extra-rounded" ? 2 : 0;
  return (
    <svg
      viewBox="-0.5 -0.5 8 8"
      aria-hidden
      className={cn("size-9 shrink-0 rounded-[5px]", className)}
      style={{ background }}
    >
      <rect
        x={0.5}
        y={0.5}
        width={6}
        height={6}
        rx={outerRadius}
        fill="none"
        stroke={foreground}
        strokeWidth={1}
      />
      {cornerDot === "dot" ? (
        <circle cx={3.5} cy={3.5} r={1.5} fill={foreground} />
      ) : (
        <rect x={2} y={2} width={3} height={3} fill={foreground} />
      )}
    </svg>
  );
}

/** Mini QR dùng bên trong swatch khung: vẫn theo pattern người dùng chọn. */
function MiniQr({
  x,
  y,
  size,
  style,
  foreground,
  background,
}: {
  x: number;
  y: number;
  size: number;
  style: DotStyle;
  foreground: string;
  background: string;
}) {
  const scale = size / 5;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect width={5} height={5} fill={background} />
      {modules(style, foreground)}
    </g>
  );
}

export function FrameSwatch({
  frame,
  dots,
  foreground,
  background,
  className,
}: {
  frame: FrameStyle;
  dots: DotStyle;
  foreground: string;
  background: string;
  className?: string;
}) {
  const label = contrastText(foreground);
  const shared = { style: dots, foreground, background };
  const box = cn("h-11 w-9 shrink-0", className);

  if (frame === "caption")
    return (
      <svg viewBox="0 0 20 24" aria-hidden className={box}>
        <rect width={20} height={24} rx={1.2} fill={foreground} />
        <MiniQr x={2} y={2} size={16} {...shared} />
        <rect
          x={5}
          y={20.4}
          width={10}
          height={1.5}
          rx={0.75}
          fill={label}
          opacity={0.92}
        />
      </svg>
    );

  if (frame === "badge")
    return (
      <svg viewBox="0 0 20 22.8" aria-hidden className={box}>
        <rect
          x={0.4}
          y={0.4}
          width={19.2}
          height={22}
          rx={0.8}
          fill={background}
          stroke={foreground}
          strokeWidth={0.4}
          strokeOpacity={0.25}
        />
        <MiniQr x={1.4} y={1} size={17.2} {...shared} />
        <rect
          x={3.2}
          y={19}
          width={13.6}
          height={2.8}
          rx={1.4}
          fill={foreground}
        />
        <rect
          x={6.4}
          y={19.9}
          width={7.2}
          height={1}
          rx={0.5}
          fill={label}
          opacity={0.92}
        />
      </svg>
    );

  if (frame === "speech")
    return (
      <svg viewBox="0 0 20 24.8" aria-hidden className={box}>
        <path
          d="M1 0H19A1 1 0 0 1 20 1V21.6A1 1 0 0 1 19 22.6H12.4L10.4 24.8L9.2 22.6H1A1 1 0 0 1 0 21.6V1A1 1 0 0 1 1 0Z"
          fill={foreground}
        />
        <MiniQr x={2.8} y={2} size={14.4} {...shared} />
        <rect
          x={5}
          y={19.2}
          width={10}
          height={1.5}
          rx={0.75}
          fill={label}
          opacity={0.92}
        />
      </svg>
    );

  if (frame === "banner")
    return (
      <svg viewBox="0 0 20 23.6" aria-hidden className={box}>
        <rect
          x={0.4}
          y={0.4}
          width={19.2}
          height={22.8}
          rx={0.7}
          fill={background}
          stroke={foreground}
          strokeWidth={0.4}
          strokeOpacity={0.25}
        />
        <path
          d="M0.7 0H19.3A0.7 0.7 0 0 1 20 0.7V3.6H0V0.7A0.7 0.7 0 0 1 0.7 0Z"
          fill={foreground}
        />
        <rect
          x={5}
          y={1.3}
          width={10}
          height={1.1}
          rx={0.55}
          fill={label}
          opacity={0.92}
        />
        <MiniQr x={0} y={3.6} size={20} {...shared} />
      </svg>
    );

  return (
    <svg viewBox="0 0 20 24" aria-hidden className={box}>
      <rect
        x={0.4}
        y={2.4}
        width={19.2}
        height={19.2}
        rx={0.7}
        fill={background}
        stroke={foreground}
        strokeWidth={0.4}
        strokeOpacity={0.25}
      />
      <MiniQr x={1.4} y={3.4} size={17.2} {...shared} />
    </svg>
  );
}
