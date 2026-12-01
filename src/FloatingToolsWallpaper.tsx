import React, { useMemo } from 'react';
import {
  Wrench,
  Hammer,
  Paintbrush,
  Scissors,
  Ruler,
  Drill,
  Axe,
  Pickaxe,
  Shovel,
  Cog,
  HardHat,
  PaintBucket,
  DraftingCompass,
  Anvil,
  Nut,
  Bolt,
} from 'lucide-react';

const TOOL_ICONS = [
  Wrench,
  Hammer,
  Paintbrush,
  Scissors,
  Ruler,
  Drill,
  Axe,
  Pickaxe,
  Shovel,
  Cog,
  HardHat,
  PaintBucket,
  DraftingCompass,
  Anvil,
  Nut,
  Bolt,
];

const TOP_CLASSES = [
  'top-[4%]', 'top-[9%]', 'top-[15%]', 'top-[21%]', 'top-[27%]',
  'top-[34%]', 'top-[41%]', 'top-[48%]', 'top-[55%]', 'top-[62%]',
  'top-[69%]', 'top-[76%]', 'top-[83%]', 'top-[90%]',
];

const LEFT_CLASSES = [
  'left-[3%]', 'left-[10%]', 'left-[18%]', 'left-[26%]', 'left-[35%]',
  'left-[44%]', 'left-[53%]', 'left-[62%]', 'left-[71%]', 'left-[80%]',
  'left-[88%]', 'left-[93%]',
];

const SIZE_CLASSES = [
  'w-6 h-6',
  'w-7 h-7',
  'w-8 h-8',
  'w-9 h-9',
  'w-10 h-10',
];

const ROTATE_CLASSES = [
  '-rotate-45',
  '-rotate-24',
  '-rotate-12',
  'rotate-0',
  'rotate-12',
  'rotate-24',
  'rotate-45',
];

const COLOR_CLASSES = [
  'text-slate-500/20',
  'text-blue-500/20',
  'text-emerald-500/20',
  'text-cyan-500/20',
  'text-amber-500/20',
];

const ANIM_CLASSES = [
  'animate-tool-float-a',
  'animate-tool-float-b',
  'animate-tool-float-c',
];

const DELAY_CLASSES = [
  '[animation-delay:0s]',
  '[animation-delay:-2s]',
  '[animation-delay:-4s]',
  '[animation-delay:-6s]',
  '[animation-delay:-8s]',
  '[animation-delay:-10s]',
];

interface FloatingToolsWallpaperProps {
  seedKey?: string;
  count?: number;
  fixed?: boolean;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export const FloatingToolsWallpaper: React.FC<FloatingToolsWallpaperProps> = ({
  seedKey = 'default',
  count = 24,
  fixed = false,
}) => {
  const items = useMemo(() => {
    return Array.from({ length: count }, (_, idx) => ({
      id: `${seedKey}-${idx}`,
      Icon: pickRandom(TOOL_ICONS),
      topClass: pickRandom(TOP_CLASSES),
      leftClass: pickRandom(LEFT_CLASSES),
      sizeClass: pickRandom(SIZE_CLASSES),
      rotateClass: pickRandom(ROTATE_CLASSES),
      colorClass: pickRandom(COLOR_CLASSES),
      animClass: pickRandom(ANIM_CLASSES),
      delayClass: pickRandom(DELAY_CLASSES),
    }));
  }, [seedKey, count]);

  return (
    <div
      aria-hidden="true"
      className={`${fixed ? 'fixed' : 'absolute'} inset-0 overflow-hidden pointer-events-none select-none z-0`}
    >
      {items.map(({ id, Icon, topClass, leftClass, sizeClass, rotateClass, colorClass, animClass, delayClass }) => (
        <div
          key={id}
          className={`absolute ${topClass} ${leftClass} ${colorClass} ${animClass} ${delayClass}`}
        >
          <Icon className={`${sizeClass} ${rotateClass}`} strokeWidth={1.75} />
        </div>
      ))}
    </div>
  );
};
