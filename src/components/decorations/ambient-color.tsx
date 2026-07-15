"use client";

import { cn } from "@/lib/utils";
import React from "react";

interface AmbientColorProps {
  className?: string;
  colors?: string[];
}

export const AmbientColor: React.FC<AmbientColorProps> = ({
  className,
  colors = ["#4338ca", "#3b82f6", "#0ea5e9"],
}) => {
  return (
    <div
      className={cn(
        "absolute inset-0 overflow-hidden pointer-events-none",
        className
      )}
    >
      {colors.map((color, index) => (
        <div
          key={index}
          className="absolute rounded-full blur-3xl opacity-20"
          style={{
            background: `radial-gradient(circle, ${color} 0%, transparent 70%)`,
            width: `${300 + index * 100}px`,
            height: `${300 + index * 100}px`,
            top: `${20 + index * 15}%`,
            left: `${10 + index * 25}%`,
            transform: `translate(-50%, -50%) rotate(${index * 45}deg)`,
          }}
        />
      ))}
    </div>
  );
};

export default AmbientColor;
