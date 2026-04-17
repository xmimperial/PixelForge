"use client";

import { create } from "zustand";
import { produce } from "immer";
import type { EditorStore, Layer, Project, Adjustment, TextData } from "./types";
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

const initializeLayerCanvas = (layer: Layer, project: Project): Layer => {
  if (layer.canvas || layer.type === 'adjustment') return layer;

  const canvas = document.createElement("canvas");
  canvas.width = project.width;
  canvas.height = project.height;
  const ctx = canvas.getContext("2d");

  if (!ctx) return layer;

  const newLayer = { ...layer, canvas, ctx };

  if (newLayer.type === "image" && typeof newLayer.data === "string" && newLayer.data) {
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
    };
    img.src = newLayer.data;
  } else if (newLayer.type === 'text' && newLayer.textData) {
     const { textData } = newLayer;
     ctx.font = `${textData.fontSize}px ${textData.fontFamily}`;
     ctx.fillStyle = textData.color;
     ctx.textAlign = textData.align;
     ctx.fillText(textData.content, textData.x, textData.y);
     if (!newLayer.data) {
       newLayer.data = canvas.toDataURL();
     } else {
       const img = new Image();
       img.onload = () => {
         ctx.drawImage(img, 0, 0);
       };
       img.src = newLayer.data;
     }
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
      project.layers.push(initializeLayerCanvas(baseLayer as Layer, project));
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
    const newLayer = initializeLayerCanvas(newLayerData as Layer, get().project);

    set(
      produce((draft: EditorStore) => {
        draft.project.layers.unshift(newLayer);
        draft.activeLayerId = newLayer.id;
      })
    );
    get().addToHistory(get().project);
  },
  
  addTextLayer: (x, y) => {
    const textData: TextData = {
      content: "New Text",
      fontFamily: "sans-serif",
      fontSize: 48,
      color: get().brush.color,
      align: 'left',
      x,
      y,
    };

    const newLayerData: Omit<Layer, 'canvas' | 'ctx'> = {
      id: uuidv4(),
      name: `Text Layer`,
      type: "text",
      visible: true,
      opacity: 1,
      blendMode: "normal",
      transform: { x: 0, y: 0, scale: 1, rotation: 0 },
      data: '',
      textData,
    };

    const newLayer = initializeLayerCanvas(newLayerData as Layer, get().project);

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

  updateTextLayer: (id, newTextData) => {
    set(produce((draft: EditorStore) => {
        const layer = draft.project.layers.find((l) => l.id === id);
        if (layer && layer.type === 'text' && layer.textData) {
            layer.textData = { ...layer.textData, ...newTextData };
        }
    }));
  },

  commitTextLayerUpdate: (id) => {
    set(produce((draft: EditorStore) => {
        const layer = draft.project.layers.find((l) => l.id === id);
        if (layer && layer.type === 'text' && layer.textData && layer.ctx && layer.canvas) {
            const { ctx, canvas, textData } = layer;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.font = `${textData.fontSize}px ${textData.fontFamily}`;
            ctx.fillStyle = textData.color;
            ctx.textAlign = textData.align;
            ctx.fillText(textData.content, textData.x, textData.y);
            layer.data = canvas.toDataURL();
        }
    }));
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
    get().addToHistory(get().project);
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
        if (draft.historyIndex < draft.history.length - 1) {
          draft.history = draft.history.slice(0, draft.historyIndex + 1);
        }
        
        const cleanProject = JSON.parse(JSON.stringify(state, (key, value) => {
            if (key === 'canvas' || key === 'ctx') {
                return undefined;
            }
            return value;
        }));

        draft.history.push(cleanProject);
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
      const newIndex = historyIndex - 1;
      const projectFromHistory = history[newIndex];
      const newProject = {
          ...projectFromHistory,
          layers: projectFromHistory.layers.map(l => initializeLayerCanvas(l as Layer, projectFromHistory))
      };
      set({ project: newProject, historyIndex: newIndex });
    }
  },

  redo: () => {
    const { history, historyIndex } = get();
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      const projectFromHistory = history[newIndex];
      const newProject = {
          ...projectFromHistory,
          layers: projectFromHistory.layers.map(l => initializeLayerCanvas(l as Layer, projectFromHistory))
      };
      set({ project: newProject, historyIndex: newIndex });
    }
  },

  openGenerativeFill: () => set({ isGenerativeFillOpen: true }),
  closeGenerativeFill: () => set({ isGenerativeFillOpen: false }),
}));

useEditorStore.subscribe((state, prevState) => {
  if (state.project.layers.length > 0 && !state.activeLayerId) {
    useEditorStore.setState({ activeLayerId: state.project.layers[0].id });
  }
  
  const hasUninitializedLayer = state.project.layers.some(l => !l.canvas && l.type !== 'adjustment');
  if (state.project !== prevState.project && hasUninitializedLayer) {
    const initializedProject = {
      ...state.project,
      layers: state.project.layers.map(l => initializeLayerCanvas(l, state.project))
    };
    useEditorStore.setState({ project: initializedProject });
  }
});
