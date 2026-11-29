"use client";

import { useState } from "react";
import MascotViewport from "./components/MascotViewport";
import { getDefaultSimParams } from "./data/freshbhojBrand";
import type { MascotMood } from "./three/mascotCreature";

const PARAMS = getDefaultSimParams();

export interface BhojuStageProps {
  mood?: { mood: MascotMood; seq: number };
}

/** The 3D Bhoju. Load it with next/dynamic and ssr: false, so three.js ships only when it is shown. */
export default function BhojuStage({ mood = { mood: "idle", seq: 0 } }: BhojuStageProps) {
  const [boop, setBoop] = useState(0);
  return (
    <MascotViewport
      params={PARAMS}
      boopSignal={boop}
      moodSignal={mood}
      mascotName="Bhoju"
      isWidgetMode
      onUserBoop={() => setBoop((n) => n + 1)}
    />
  );
}
