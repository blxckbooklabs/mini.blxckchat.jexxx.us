"use client";

import { cn } from "@/lib/utils";
import React, { useState } from "react";

interface BeamProps {
  className?: string;
  colorFrom?: string;
  colorTo?: string;
  delay?: number;
  duration?: number;
  width?: number;
}

// Generate random values outside component or use props
const getRandomValue = (min: number, max: number) => min + Math.random() * (max - min);

export const Beam: React.FC<BeamProps> = ({
  className,
  colorFrom = "#18CCFC",
  colorTo = "#6344F5",
  delay: propDelay,
  duration: propDuration,
  width: propWidth,
}) => {
  // Use state initialized once to avoid re-randomizing on re-renders
  const [styles] = useState(() => ({
    delay: propDelay ?? getRandomValue(0, 3),
    duration: propDuration ?? getRandomValue(2, 4),
    width: propWidth ?? getRandomValue(1, 3),
  }));

  return (
    <div
      className={cn(
        "absolute top-0 left-1/2 h-full -translate-x-1/2 pointer-events-none overflow-hidden",
        className
      )}
      style={{
        width: `${styles.width}px`,
      }}
    >
      <div
        className="w-full h-[200px] animate-beam"
        style={{
          background: `linear-gradient(180deg, transparent 0%, ${colorFrom} 50%, ${colorTo} 100%)`,
          animationDelay: `${styles.delay}s`,
          animationDuration: `${styles.duration}s`,
        }}
      />
    </div>
  );
};

interface BeamsProps {
  className?: string;
  beamCount?: number;
}

export const Beams: React.FC<BeamsProps> = ({ className, beamCount = 5 }) => {
  return (
    <div className={cn("absolute inset-0 overflow-hidden", className)}>
      {Array.from({ length: beamCount }).map((_, i) => (
        <Beam
          key={i}
          className={cn(
            "absolute",
            i === 0 && "left-[10%]",
            i === 1 && "left-[30%]",
            i === 2 && "left-[50%]",
            i === 3 && "left-[70%]",
            i === 4 && "left-[90%]"
          )}
        />
      ))}
    </div>
  );
};

export default Beam;
