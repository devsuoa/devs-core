import { createContext, useContext } from "react";

/**
 * True while rendering the off-screen copy that gets saved as a PNG.
 *
 * Safari's capture (html-to-image draws the DOM through an SVG foreignObject)
 * drops text-shadow, box-shadow and -webkit-text-stroke, so components that
 * rely on them draw those layers as plain offset copies instead when this is set.
 */
export const ExportModeContext = createContext(false);

export const useExportMode = () => useContext(ExportModeContext);
