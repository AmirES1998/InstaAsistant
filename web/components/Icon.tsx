import type { ComponentProps } from "react";
import { Aperture } from "@phosphor-icons/react/dist/ssr/Aperture";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr/ArrowLeft";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { Sparkle } from "@phosphor-icons/react/dist/ssr/Sparkle";
import { Play } from "@phosphor-icons/react/dist/ssr/Play";
import { TrendUp } from "@phosphor-icons/react/dist/ssr/TrendUp";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/ssr/MagnifyingGlass";
import { Clock } from "@phosphor-icons/react/dist/ssr/Clock";
import { Hash } from "@phosphor-icons/react/dist/ssr/Hash";
import { Stack } from "@phosphor-icons/react/dist/ssr/Stack";
import { SignOut } from "@phosphor-icons/react/dist/ssr/SignOut";
import { Wallet } from "@phosphor-icons/react/dist/ssr/Wallet";
import { InstagramLogo } from "@phosphor-icons/react/dist/ssr/InstagramLogo";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { Lightbulb } from "@phosphor-icons/react/dist/ssr/Lightbulb";
import { Lock } from "@phosphor-icons/react/dist/ssr/Lock";
import { Sun } from "@phosphor-icons/react/dist/ssr/Sun";
import { Moon } from "@phosphor-icons/react/dist/ssr/Moon";

const icons = {
  aperture: Aperture, arrowLeft: ArrowLeft, arrowUpRight: ArrowUpRight,
  sparkle: Sparkle, play: Play, trend: TrendUp, search: MagnifyingGlass,
  clock: Clock, hash: Hash, stack: Stack, logout: SignOut, wallet: Wallet,
  instagram: InstagramLogo, check: CheckCircle, idea: Lightbulb, lock: Lock,
  sun: Sun, moon: Moon,
};

export function Icon({ name, size = 22, ...props }: Omit<ComponentProps<typeof Aperture>, "name"> & { name: keyof typeof icons }) {
  const Symbol = icons[name];
  return <Symbol size={size} weight="duotone" aria-hidden="true" focusable="false" {...props} />;
}
