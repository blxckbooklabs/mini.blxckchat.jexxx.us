"use client";

import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import React, { useId } from "react";

interface CoverProps {
  children?: React.ReactNode;
  className?: string;
}

export const Cover: React.FC<CoverProps> = ({ children, className }) => {
  const uniqueId = useId();

  return (
    <span
      className={cn(
        "relative inline-block px-2 py-1 group/cover",
        className
      )}
    >
      <span className="relative z-10 group-hover/cover:text-white transition-colors duration-300">
        {children}
      </span>
      <span className="absolute inset-0 bg-linear-to-r from-violet-600 to-cyan-600 rounded opacity-0 group-hover/cover:opacity-100 transition-opacity duration-300" />
      <CircleIcon className="absolute -top-2 -left-2 opacity-0 group-hover/cover:opacity-100" id={`${uniqueId}-tl`} />
      <CircleIcon className="absolute -top-2 -right-2 opacity-0 group-hover/cover:opacity-100" id={`${uniqueId}-tr`} />
      <CircleIcon className="absolute -bottom-2 -left-2 opacity-0 group-hover/cover:opacity-100" id={`${uniqueId}-bl`} />
      <CircleIcon className="absolute -bottom-2 -right-2 opacity-0 group-hover/cover:opacity-100" id={`${uniqueId}-br`} />
    </span>
  );
};

interface CircleIconProps {
  className?: string;
  id: string;
}

const CircleIcon: React.FC<CircleIconProps> = ({ className, id }) => {
  return (
    <motion.div
      className={cn("h-3 w-3 rounded-full", className)}
      initial={{ opacity: 0, scale: 0 }}
      animate={{
        opacity: [0, 1, 0.5, 1],
        scale: [0.5, 1, 0.8, 1],
      }}
      transition={{
        duration: 2,
        repeat: Infinity,
        repeatType: "loop",
      }}
    >
      <svg viewBox="0 0 12 12" className="h-full w-full">
        <defs>
          <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
        </defs>
        <circle cx="6" cy="6" r="5" fill={`url(#${id})`} />
      </svg>
    </motion.div>
  );
};

export default Cover;
