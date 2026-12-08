"use client";

/**
 * AnimateBox.dev — Cursor Rainbow (React)
 * https://animatebox.dev
 *
 * Fine pixel grid trail with rainbow hues along the pointer path.
 * Client component — mount on a sized container.
 * © AnimateBox.dev — free / licensed use per product terms.
 */

import { useEffect, useRef } from "react";
import { createCursorRainbow } from "./cursor-rainbow.js";
import "./CursorRainbow.css";

/**
 * @param {{
 *   text?: string,
 *   background?: string,
 *   textColor?: string,
 *   fontSize?: number,
 *   fontWeight?: number | string,
 *   letterSpacing?: string,
 *   lineHeight?: number | string,
 *   invert?: boolean,
 *   columns?: number,
 *   pixelColor?: string,
 *   rainbow?: boolean,
 *   hueSpeed?: number,
 *   saturation?: number,
 *   lightness?: number,
 *   pixelGap?: number,
 *   pixelRadius?: number,
 *   hold?: number,
 *   fade?: number,
 *   reach?: number,
 *   className?: string,
 *   style?: import("react").CSSProperties,
 * }} props
 */
export function CursorRainbow({
  text = "LEAVE A RAINBOW\nIN YOUR WAKE",
  background = "#0b0b0c",
  textColor = "#ffffff",
  fontSize = 76,
  fontWeight = 700,
  letterSpacing = "-0.03em",
  lineHeight = 1.04,
  invert = true,
  columns = 56,
  pixelColor = "#ffffff",
  rainbow = true,
  hueSpeed = 0.42,
  saturation = 100,
  lightness = 58,
  pixelGap = 0,
  pixelRadius = 0,
  hold = 0.3,
  fade = 0.45,
  reach = 0,
  className = "",
  style,
}) {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const instance = createCursorRainbow(root, {
      text,
      background,
      textColor,
      fontSize,
      fontWeight,
      letterSpacing,
      lineHeight,
      invert,
      columns,
      pixelColor,
      rainbow,
      hueSpeed,
      saturation,
      lightness,
      pixelGap,
      pixelRadius,
      hold,
      fade,
      reach,
    });

    return () => instance.destroy();
  }, [
    text,
    background,
    textColor,
    fontSize,
    fontWeight,
    letterSpacing,
    lineHeight,
    invert,
    columns,
    pixelColor,
    rainbow,
    hueSpeed,
    saturation,
    lightness,
    pixelGap,
    pixelRadius,
    hold,
    fade,
    reach,
  ]);

  return (
    <div
      ref={rootRef}
      className={`ab-cursor-rainbow ${className}`.trim()}
      style={style}
      data-animatebox="cursor-rainbow"
      data-ab-brand="AnimateBox.dev"
      aria-hidden="true"
    />
  );
}

export default CursorRainbow;
