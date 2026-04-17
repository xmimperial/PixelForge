"use client";

export type Tool =
  | "move"
  | "brush"
  | "eraser"
  | "selection"
  | "lasso"
  | "text"
  | "pan"
  | "zoom"
  | "color-picker"
  | "fill";

export type BlendMode =
  | "normal"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "hard-light"
  | "soft-light"
  | "difference"
  | "exclusion"
  | "hue"
  | "saturation"
  | "color"
  | "luminosity";

export interface Transform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export type AdjustmentType = "brightness-contrast" | "gaussian-blur";

export interface Adjustment {
  type: AdjustmentType;
  settings: Record<string, number>;
}

export interface TextData {
  content: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  align: "left" | "center" | "right";
  x: number;
  y: number;
}

export interface Layer {
  id: string;
  name: string;
  type: "image" | "text" | "adjustment";
  visible: boolean;
  opacity: number;
  blendMode: BlendMode;
  transform: Transform;
  data: string; // dataURL for image layers or rasterized text
  textData?: TextData;
  adjustment?: Adjustment;
  mask?: string; // dataURL for the mask
  maskEnabled?: boolean;
  dirty?: number;
  canvas?: HTMLCanvasElement;
  ctx?: CanvasRenderingContext2D;
  maskCanvas?: HTMLCanvasElement;
  maskCtx?: CanvasRenderingContext2D;
}

export interface Selection {
  x: number;
  y: number;
  width: number;
  height: number;
  path?: { x: number; y: number }[];
}

export interface Project {
  id: string;
  name: string;
  width: number;
  height: number;
  layers: Layer[];
}

export interface EditorState {
  project: Project;
  activeTool: Tool;
  activeLayerId: string | null;
  activeEditTarget: "layer" | "mask";
  selection: Selection | null;
  brush: {
    size: number;
    color: string;
    opacity: number;
  };
  canvasState: {
    zoom: number;
    pan: { x: number; y: number };
  };
  isPanning: boolean;
  isDrawing: boolean;
  isSelecting: boolean;
  isTransforming: boolean;
  history: Project[];
  historyIndex: number;
  isGenerativeFillOpen: boolean;
}

export interface EditorActions {
  initProject: (width: number, height: number, image?: HTMLImageElement) => void;
  setActiveTool: (tool: Tool) => void;
  addLayer: (image?: HTMLImageElement, name?: string) => void;
  addTextLayer: (x: number, y: number) => void;
  addAdjustmentLayer: (adjustment: Adjustment) => void;
  removeLayer: (id: string) => void;
  setActiveLayerId: (id: string | null) => void;
  updateLayer: (id: string, newProps: Partial<Layer>) => void;
  updateLayerData: (id: string, dataUrl: string) => void;
  updateLayerMaskData: (id: string, dataUrl: string) => void;
  updateTextLayer: (id: string, newTextData: Partial<TextData>) => void;
  commitTextLayerUpdate: (id: string) => void;
  updateAdjustment: (layerId: string, settings: Record<string, number>) => void;
  setLayerVisibility: (id: string, visible: boolean) => void;
  reorderLayers: (fromIndex: number, toIndex: number) => void;
  setBrushSize: (size: number) => void;
  setBrushColor: (color: string) => void;
  setBrushOpacity: (opacity: number) => void;
  setCanvasState: (
    state: Partial<{ zoom: number; pan: { x: number; y: number } }>
  ) => void;
  setSelection: (selection: Selection | null) => void;
  setIsPanning: (panning: boolean) => void;
  setIsDrawing: (drawing: boolean) => void;
  setIsSelecting: (selecting: boolean) => void;
  setIsTransforming: (transforming: boolean) => void;
  undo: () => void;
  redo: () => void;
  addToHistory: (state: Project) => void;
  openGenerativeFill: () => void;
  closeGenerativeFill: () => void;
  addLayerMask: (layerId: string) => void;
  setLayerMaskEnabled: (layerId: string, enabled: boolean) => void;
  setActiveEditTarget: (target: "layer" | "mask") => void;
  setProject: (project: Project) => void;
}

export type EditorStore = EditorState & EditorActions;
