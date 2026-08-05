import type { QrDesign } from "@qr/qr-core";
import type { ReactNode } from "react";
import { contrastText, cornerDotPath, dotPatternPath, qrPaperColor } from "@/lib/qr-renderer";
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
  if (["diamond", "cross", "mosaic", "plus", "star", "heart", "sparkle", "small-square"].includes(style))
    return <path key={key} d={dotPatternPath(style as Parameters<typeof dotPatternPath>[0], x, y, 1)} fill={fill} />;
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
    cornerSquare === "dot"
      ? 3.5
      : cornerSquare === "extra-rounded"
        ? 2
        : cornerSquare === "rounded"
          ? 1
          : 0;
  const classy = cornerSquare === "classy" || cornerSquare === "classy-rounded";
  return (
    <svg
      viewBox="-0.5 -0.5 8 8"
      aria-hidden
      className={cn("size-9 shrink-0 rounded-[5px]", className)}
      style={{ background }}
    >
      {classy ? (
        <path
          d={cornerSquare === "classy" ? "M.5.5H4A2.5 2.5 0 0 1 6.5 3V6.5H3A2.5 2.5 0 0 1 .5 4Z" : "M.5.5H4.5A2 2 0 0 1 6.5 2.5V6.5H2.5A2 2 0 0 1 .5 4.5Z"}
          fill="none"
          stroke={foreground}
          strokeWidth={1}
        />
      ) : (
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
      )}
      {cornerDot === "dot" ? (
        <circle cx={3.5} cy={3.5} r={1.5} fill={foreground} />
      ) : cornerDot !== "square" ? (
        <path d={cornerDotPath(cornerDot, 2, 2, 3)} fill={foreground} />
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

function FrameSvg({
  viewBox,
  className,
  children,
}: {
  viewBox: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox={viewBox}
      aria-hidden
      className={cn("h-11 w-12 shrink-0", className)}
    >
      {children}
    </svg>
  );
}

function SwatchLine({
  d,
  color,
  width = 2.5,
}: {
  d: string;
  color: string;
  width?: number;
}) {
  return (
    <path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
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
  const paper = qrPaperColor(background, foreground, frame);
  const shared = { style: dots, foreground, background: paper };
  const box = cn("h-11 w-9 shrink-0", className);

  if (frame === "tote-bag")
    return (
      <FrameSvg viewBox="0 0 100 135" className={className}>
        <path d="M7 25Q7 20 12 20H88Q93 20 93 25L97 126Q97 135 88 135H12Q3 135 3 126Z" fill={background} stroke={foreground} strokeWidth={4} />
        <path d="M29 21V11L37 3H63L71 11V21H62V13H38V21Z" fill={foreground} />
        <path d="M4 105H96L97 126Q97 135 88 135H12Q3 135 3 126Z" fill={foreground} />
        <MiniQr x={12} y={24} size={76} {...shared} />
        <rect x={32} y={118} width={36} height={4} rx={2} fill={label} />
      </FrameSvg>
    );

  if (frame === "ribbon")
    return (
      <FrameSvg viewBox="0 0 118 105" className={className}>
        <path d="M0 73L13 52H105L118 73L105 94H13Z" fill={foreground} opacity={0.72} />
        <rect x={16} width={86} height={102} rx={4} fill={foreground} />
        <rect x={20} y={4} width={78} height={73} rx={2} fill={paper} />
        <MiniQr x={25} y={8} size={68} {...shared} />
        <rect x={41} y={87} width={36} height={4} rx={2} fill={label} />
      </FrameSvg>
    );

  if (frame === "pin-footer")
    return (
      <FrameSvg viewBox="0 0 100 120" className={className}>
        <rect x={2} width={96} height={120} rx={4} fill={foreground} />
        <rect x={5} y={4} width={90} height={88} fill={paper} />
        <path d="M44 96L50 88L56 96Z" fill={foreground} />
        <MiniQr x={10} y={8} size={80} {...shared} />
        <rect x={32} y={106} width={36} height={4} rx={2} fill={label} />
      </FrameSvg>
    );

  if (frame === "phone")
    return (
      <FrameSvg viewBox="0 0 100 150" className={className}>
        <rect width={100} height={150} rx={4} fill={foreground} />
        <rect x={4} y={23} width={92} height={105} rx={4} fill={paper} />
        <circle cx={50} cy={139} r={7} fill={paper} stroke={label} strokeWidth={1.5} />
        <circle cx={43} cy={12} r={2} fill={label} />
        <rect x={47} y={10.5} width={13} height={3} rx={1.5} fill={label} />
        <MiniQr x={14} y={31} size={72} {...shared} />
        <rect x={32} y={114} width={36} height={4} rx={2} fill={foreground} />
      </FrameSvg>
    );

  if (frame === "pointer-caption")
    return (
      <FrameSvg viewBox="0 0 100 120" className={className}>
        <rect x={2} width={96} height={92} rx={3} fill={background} stroke={foreground} strokeWidth={3} />
        <rect y={99} width={100} height={21} rx={3} fill={foreground} />
        <path d="M43 99L50 91L57 99Z" fill={foreground} />
        <MiniQr x={10} y={6} size={80} {...shared} />
        <rect x={32} y={108} width={36} height={4} rx={2} fill={label} />
      </FrameSvg>
    );

  if (frame === "detached-caption")
    return (
      <FrameSvg viewBox="0 0 100 128" className={className}>
        <rect x={2} width={96} height={94} rx={3} fill={background} stroke={foreground} strokeWidth={3} />
        <rect y={101} width={100} height={23} rx={3} fill={foreground} />
        <MiniQr x={10} y={7} size={80} {...shared} />
        <rect x={32} y={111} width={36} height={4} rx={2} fill={label} />
      </FrameSvg>
    );


  if (frame === "beer-mug")
    return (
      <FrameSvg viewBox="0 0 118 145" className={className}>
        <SwatchLine d="M19 45Q10 39 16 27Q16 15 29 14Q38 5 49 13Q62 5 71 15Q84 12 91 23Q97 31 91 45" color={foreground} />
        <rect x={18} y={42} width={76} height={103} rx={5} fill={foreground} />
        <rect x={22} y={47} width={68} height={72} fill={paper} />
        <SwatchLine d="M94 56H105Q114 56 114 66V99Q114 109 104 109H94" color={foreground} width={4} />
        <MiniQr x={28} y={53} size={56} {...shared} />
        <rect x={38} y={131} width={36} height={4} rx={2} fill={label} />
      </FrameSvg>
    );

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
