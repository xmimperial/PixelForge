"use client";

import { create } from "zustand";
import { produce } from "immer";
import type { EditorStore, Layer, Project, Adjustment } from "./types";
import { v4 as uuidv4 } from "uuid";

const MAX_HISTORY = 50;

const createNewLayer = (
  name: string,
  image?: HTMLImageElement
): Omit<Layer, "canvas" | "ctx"> => {
  const newLayer: Omit<Layer, "canvas" | "ctx"> = {
    id: uuidv4(),
    name,
    type: "image",
    visible: true,
    opacity: 1,
    blendMode: "normal",
    transform: { x: 0, y: 0, scale: 1, rotation: 0 },
    data: "",
  };
  if (image) {
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(image, 0, 0);
      newLayer.data = canvas.toDataURL();
    }
  }
  return newLayer;
};

const initializeLayerCanvas = (layer: Layer): Layer => {
  if (layer.canvas || layer.type === 'adjustment') return layer;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) return layer;

  const newLayer = { ...layer, canvas, ctx };

  if (typeof newLayer.data === "string" && newLayer.data) {
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
    };
    img.src = newLayer.data;
  }
  return newLayer;
};

export const useEditorStore = create<EditorStore>((set, get) => ({
  project: {
    id: uuidv4(),
    name: "Untitled Project",
    width: 800,
    height: 600,
    layers: [],
  },
  activeTool: "brush",
  activeLayerId: null,
  selection: null,
  brush: { size: 20, color: "#ffffff", opacity: 1 },
  canvasState: { zoom: 1, pan: { x: 0, y: 0 } },
  isPanning: false,
  isDrawing: false,
  isSelecting: false,
  isTransforming: false,
  history: [],
  historyIndex: -1,
  isGenerativeFillOpen: false,

  initProject: (width, height, image) => {
    const project: Project = {
      id: uuidv4(),
      name: "New Project",
      width,
      height,
      layers: [],
    };
    if (image) {
      const baseLayer = createNewLayer("Background", image);
      project.layers.push(initializeLayerCanvas(baseLayer as Layer));
    }

    set(
      produce((draft: EditorStore) => {
        draft.project = project;
        draft.activeLayerId = project.layers[0]?.id || null;
        draft.history = [project];
        draft.historyIndex = 0;
        draft.canvasState = { zoom: 1, pan: { x: 0, y: 0 } };
      })
    );
  },

  setActiveTool: (tool) => set({ activeTool: tool }),

  addLayer: (image, name = `Layer ${get().project.layers.length + 1}`) => {
    const newLayerData = createNewLayer(name, image);
    const newLayer = initializeLayerCanvas(newLayerData as Layer);

    set(
      produce((draft: EditorStore) => {
        draft.project.layers.unshift(newLayer);
        draft.activeLayerId = newLayer.id;
      })
    );
    get().addToHistory(get().project);
  },

  addAdjustmentLayer: (adjustment) => {
    const name = `${
      adjustment.type.charAt(0).toUpperCase() + adjustment.type.slice(1)
    } Adjustment`;
    const newLayer: Layer = {
      id: uuidv4(),
      name,
      type: "adjustment",
      visible: true,
      opacity: 1,
      blendMode: "normal",
      transform: { x: 0, y: 0, scale: 1, rotation: 0 },
      data: "",
      adjustment,
    };

    set(
      produce((draft: EditorStore) => {
        draft.project.layers.unshift(newLayer);
        draft.activeLayerId = newLayer.id;
      })
    );
    get().addToHistory(get().project);
  },

  removeLayer: (id) => {
    set(
      produce((draft: EditorStore) => {
        draft.project.layers = draft.project.layers.filter(
          (layer) => layer.id !== id
        );
        if (draft.activeLayerId === id) {
          draft.activeLayerId = draft.project.layers[0]?.id || null;
        }
      })
    );
    get().addToHistory(get().project);
  },

  setActiveLayerId: (id) => set({ activeLayerId: id }),

  updateLayer: (id, newProps) => {
    set(
      produce((draft: EditorStore) => {
        const layer = draft.project.layers.find((l) => l.id === id);
        if (layer) {
          Object.assign(layer, newProps);
        }
      })
    );
    // Note: for performance, some updates might not warrant a history entry
  },

  updateLayerData: (id, dataUrl) => {
    set(
      produce((draft: EditorStore) => {
        const layer = draft.project.layers.find((l) => l.id === id);
        if (layer) {
          layer.data = dataUrl;
          if (layer.canvas) {
            const ctx = layer.canvas.getContext("2d");
            const img = new Image();
            img.onload = () => {
              if (ctx) {
                ctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
                layer.canvas.width = img.width;
                layer.canvas.height = img.height;
                ctx.drawImage(img, 0, 0);
              }
            };
            img.src = dataUrl;
          }
        }
      })
    );
    get().addToHistory(get().project);
  },

  updateAdjustment: (layerId, settings) => {
    set(
      produce((draft: EditorStore) => {
        const layer = draft.project.layers.find((l) => l.id === layerId);
        if (layer && layer.type === "adjustment" && layer.adjustment) {
          layer.adjustment.settings = {
            ...layer.adjustment.settings,
            ...settings,
          };
        }
      })
    );
  },

  setLayerVisibility: (id, visible) => {
    set(
      produce((draft: EditorStore) => {
        const layer = draft.project.layers.find((l) => l.id === id);
        if (layer) layer.visible = visible;
      })
    );
  },

  reorderLayers: (fromIndex, toIndex) => {
    set(
      produce((draft: EditorStore) => {
        const [movedLayer] = draft.project.layers.splice(fromIndex, 1);
        draft.project.layers.splice(toIndex, 0, movedLayer);
      })
    );
    get().addToHistory(get().project);
  },

  setBrushSize: (size) => set(produce((draft) => (draft.brush.size = size))),
  setBrushColor: (color) =>
    set(produce((draft) => (draft.brush.color = color))),
  setBrushOpacity: (opacity) =>
    set(produce((draft) => (draft.brush.opacity = opacity))),

  setCanvasState: (state) =>
    set(produce((draft) => Object.assign(draft.canvasState, state))),
  setSelection: (selection) => set({ selection }),
  setIsPanning: (panning) => set({ isPanning: panning }),
  setIsDrawing: (drawing) => set({ isDrawing: drawing }),
  setIsSelecting: (selecting) => set({ isSelecting: selecting }),
  setIsTransforming: (transforming) => set({ isTransforming: transforming }),

  addToHistory: (state) => {
    set(
      produce((draft: EditorStore) => {
        // If we are not at the end of history, truncate it
        if (draft.historyIndex < draft.history.length - 1) {
          draft.history = draft.history.slice(0, draft.historyIndex + 1);
        }
        draft.history.push(state);
        // Limit history size
        if (draft.history.length > MAX_HISTORY) {
          draft.history.shift();
        }
        draft.historyIndex = draft.history.length - 1;
      })
    );
  },

  undo: () => {
    const { history, historyIndex } = get();
    if (historyIndex > 0) {
      set({
        historyIndex: historyIndex - 1,
        project: history[historyIndex - 1],
      });
    }
  },
  redo: () => {
    const { history, historyIndex } = get();
    if (historyIndex < history.length - 1) {
      set({
        historyIndex: historyIndex + 1,
        project: history[historyIndex + 1],
      });
    }
  },

  openGenerativeFill: () => set({ isGenerativeFillOpen: true }),
  closeGenerativeFill: () => set({ isGenerativeFillOpen: false }),
}));

useEditorStore.subscribe((state, prevState) => {
    if (state.project.layers !== prevState.project.layers && state.project.layers.some(l => !l.canvas && l.type !== 'adjustment')) {
      useEditorStore.setState(
        produce((draft: EditorStore) => {
          draft.project.layers = draft.project.layers.map(initializeLayerCanvas);
        })
      );
    }
  });
