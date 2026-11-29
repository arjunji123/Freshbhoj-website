"use client";

import { useState } from "react";
import MascotViewport from "./components/MascotViewport";
import { getDefaultSimParams } from "./data/freshbhojBrand";
import type { MascotMood } from "./three/mascotCreature";

const PARAMS = getDefaultSimParams();
const IDLE: { mood: MascotMood; seq: number } = { mood: "idle", seq: 0 };

export interface BhojuStageProps {
  mood?: { mood: MascotMood; seq: number };
  background?: string;
}

/** The 3D Bhoju. Load it with next/dynamic and ssr: false, so three.js ships only when it is shown. */
export default function BhojuStage({ mood = IDLE, background }: BhojuStageProps) {
  const [boop, setBoop] = useState(0);
  return (
    <MascotViewport
      params={PARAMS}
      boopSignal={boop}
      moodSignal={mood}
      mascotName="Bhoju"
      isWidgetMode
      background={background}
      onUserBoop={() => setBoop((n) => n + 1)}
    />
  );
}
