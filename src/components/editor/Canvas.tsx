"use client";

import React, { useRef, useEffect, useCallback, useState } from "react";
import { useEditorStore } from "@/lib/state";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export default function Canvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const {
    project,
    activeTool,
    brush,
    activeLayerId,
    activeEditTarget,
    canvasState,
    setCanvasState,
    updateLayer,
    updateLayerData,
    updateLayerMaskData,
    setBrushColor,
    isDrawing,
    setIsDrawing,
    isPanning,
    setIsPanning,
    selection,
    setSelection,
    isSelecting,
    setIsSelecting,
    isTransforming,
    setIsTransforming,
    addToHistory,
    initProject,
    addTextLayer,
  } = useEditorStore();

  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(
    null
  );

  const getCanvasCoordinates = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const { zoom, pan } = canvasState;
    const x = (e.clientX - rect.left) / zoom - pan.x / zoom;
    const y = (e.clientY - rect.top) / zoom - pan.y / zoom;
    return { x, y };
  };

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx || !canvas) return;

    const { width, height } = project;
    canvas.width = containerRef.current?.clientWidth || width;
    canvas.height = containerRef.current?.clientHeight || height;

    ctx.fillStyle = "#2a262d"; // A slightly different dark color
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const { zoom, pan } = canvasState;

    const projectX = (canvas.width - width * zoom) / 2 + pan.x;
    const projectY = (canvas.height - height * zoom) / 2 + pan.y;

    const offscreenCanvas = document.createElement("canvas");
    offscreenCanvas.width = width;
    offscreenCanvas.height = height;
    const offscreenCtx = offscreenCanvas.getContext("2d", { willReadFrequently: true });
    if (!offscreenCtx) return;

    const patternCanvas = document.createElement("canvas");
    const patternContext = patternCanvas.getContext("2d");
    const TILE_SIZE = 16;
    patternCanvas.width = TILE_SIZE * 2;
    patternCanvas.height = TILE_SIZE * 2;
    if (patternContext) {
      patternContext.fillStyle = "#1e1a21";
      patternContext.fillRect(0, 0, patternCanvas.width, patternCanvas.height);
      patternContext.fillStyle = "#2a262d";
      patternContext.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
      patternContext.fillRect(TILE_SIZE, TILE_SIZE, TILE_SIZE, TILE_SIZE);
      const pattern = offscreenCtx.createPattern(patternCanvas, "repeat");
      if (pattern) {
        offscreenCtx.fillStyle = pattern;
        offscreenCtx.fillRect(0, 0, width, height);
      }
    }

    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = width;
    tempCanvas.height = height;
    const tempCtx = tempCanvas.getContext("2d");
    if (!tempCtx) return;

    [...project.layers].reverse().forEach((layer) => {
      if (!layer.visible) return;

      if (layer.type === 'text' && layer.textData && layer.ctx && layer.canvas) {
        const { ctx, canvas, textData } = layer;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.font = `${textData.fontSize}px ${textData.fontFamily}`;
        ctx.fillStyle = textData.color;
        ctx.textAlign = textData.align;
        ctx.fillText(textData.content, textData.x, textData.y);
      }

      if (layer.type === "adjustment" && layer.adjustment) {
        tempCtx.clearRect(0, 0, width, height);
        tempCtx.drawImage(offscreenCanvas, 0, 0);

        offscreenCtx.clearRect(0, 0, width, height);

        let filterString = "";
        const { type, settings } = layer.adjustment;

        if (type === "brightness-contrast") {
          const brightness = 1 + (settings.brightness || 0) / 100;
          const contrast = 1 + (settings.contrast || 0) / 100;
          filterString += `brightness(${brightness}) contrast(${contrast}) `;
        }

        if (type === "gaussian-blur") {
            const radius = settings.radius || 0;
            filterString += `blur(${radius}px) `;
        }
        
        offscreenCtx.filter = filterString.trim();
        offscreenCtx.drawImage(tempCanvas, 0, 0);
        offscreenCtx.filter = "none";

      } else if (layer.canvas) {
        if (layer.maskCanvas && layer.maskEnabled) {
            const maskedLayerCanvas = document.createElement('canvas');
            maskedLayerCanvas.width = width;
            maskedLayerCanvas.height = height;
            const maskedCtx = maskedLayerCanvas.getContext('2d');
            if (maskedCtx) {
                maskedCtx.drawImage(layer.canvas, layer.transform.x, layer.transform.y);
                maskedCtx.globalCompositeOperation = 'destination-in';
                maskedCtx.drawImage(layer.maskCanvas, layer.transform.x, layer.transform.y);
                
                offscreenCtx.globalAlpha = layer.opacity;
                offscreenCtx.globalCompositeOperation = layer.blendMode;
                offscreenCtx.drawImage(maskedLayerCanvas, 0, 0);
            }
        } else {
            offscreenCtx.globalAlpha = layer.opacity;
            offscreenCtx.globalCompositeOperation = layer.blendMode;
            offscreenCtx.drawImage(layer.canvas, layer.transform.x, layer.transform.y);
        }
      }
    });

    ctx.save();
    ctx.translate(projectX, projectY);
    ctx.scale(zoom, zoom);
    ctx.drawImage(offscreenCanvas, 0, 0);

    if (selection) {
      ctx.strokeStyle = "rgba(102, 166, 255, 1)";
      ctx.lineWidth = 1 / zoom;
      ctx.setLineDash([4 / zoom, 2 / zoom]);

      if (selection.path && selection.path.length > 0) {
        const path2D = new Path2D();
        path2D.moveTo(selection.path[0].x, selection.path[0].y);
        for(let i = 1; i < selection.path.length; i++) {
          path2D.lineTo(selection.path[i].x, selection.path[i].y);
        }
        if(!isSelecting) {
          path2D.closePath();
        }
        ctx.stroke(path2D);
      } else {
        ctx.strokeRect(
          selection.x,
          selection.y,
          selection.width,
          selection.height
        );
      }
      ctx.setLineDash([]);
    }

    ctx.restore();
  }, [project, canvasState, selection, isSelecting, activeTool]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      const handleWheel = (e: WheelEvent) => {
        e.preventDefault();
        const { zoom } = canvasState;
        const newZoom = Math.max(0.1, Math.min(10, zoom - e.deltaY * 0.001));
        setCanvasState({ zoom: newZoom });
      };
      canvas.addEventListener("wheel", handleWheel);
      return () => canvas.removeEventListener("wheel", handleWheel);
    }
  }, [canvasState, setCanvasState]);

  useEffect(() => {
    draw();
  }, [draw]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 1 || e.buttons === 4 || e.altKey) {
      setIsPanning(true);
      return;
    }
    const coords = getCanvasCoordinates(e);
    setStartPoint(coords);
    if (activeTool === "brush" || activeTool === "eraser") {
      setIsDrawing(true);
      drawOnLayer(coords.x, coords.y, coords.x, coords.y, true);
    } else if (activeTool === "selection") {
      setIsSelecting(true);
      setSelection({ x: coords.x, y: coords.y, width: 0, height: 0 });
    } else if (activeTool === "lasso") {
      setIsSelecting(true);
      setSelection({
        x: coords.x,
        y: coords.y,
        width: 0,
        height: 0,
        path: [coords],
      });
    } else if (activeTool === 'move' && activeLayerId) {
        setIsTransforming(true);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setCanvasState({
        pan: { x: canvasState.pan.x + e.movementX, y: canvasState.pan.y + e.movementY },
      });
      return;
    }
    const coords = getCanvasCoordinates(e);
    if (isTransforming && activeLayerId) {
        const activeLayer = project.layers.find(l => l.id === activeLayerId);
        if (activeLayer) {
            const newTransform = {
                ...activeLayer.transform,
                x: activeLayer.transform.x + e.movementX / canvasState.zoom,
                y: activeLayer.transform.y + e.movementY / canvasState.zoom,
            };
            updateLayer(activeLayerId, { transform: newTransform });
        }
        return;
    }
    if (isDrawing && startPoint) {
      drawOnLayer(startPoint.x, startPoint.y, coords.x, coords.y);
      setStartPoint(coords);
    } else if (isSelecting && startPoint) {
      if (activeTool === "selection") {
        setSelection({
          x: Math.min(startPoint.x, coords.x),
          y: Math.min(startPoint.y, coords.y),
          width: Math.abs(coords.x - startPoint.x),
          height: Math.abs(coords.y - startPoint.y),
        });
      } else if (activeTool === "lasso" && selection?.path) {
        const newPath = [...selection.path, coords];

        const xs = newPath.map((p) => p.x);
        const ys = newPath.map((p) => p.y);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);

        setSelection({
          path: newPath,
          x: minX,
          y: minY,
          width: maxX - minX,
          height: maxY - minY,
        });
      }
    }
  };

  const handleMouseUp = () => {
    if (isDrawing) {
      const activeLayer = project.layers.find((l) => l.id === activeLayerId);
      if (activeLayer) {
        if(activeEditTarget === 'mask' && activeLayer.maskCanvas){
            updateLayerMaskData(activeLayer.id, activeLayer.maskCanvas.toDataURL());
        } else if (activeEditTarget === 'layer' && activeLayer.canvas) {
            updateLayerData(activeLayer.id, activeLayer.canvas.toDataURL());
        }
      }
    } else if (isSelecting || isTransforming) {
      addToHistory(project);
    }
    
    setIsDrawing(false);
    setIsPanning(false);
    setIsSelecting(false);
    setIsTransforming(false);
    setStartPoint(null);
  };
  
  const floodFill = (startX: number, startY: number) => {
    const activeLayer = project.layers.find((l) => l.id === activeLayerId);
    if (!activeLayerId) {
        toast({ title: "No Layer Selected", description: "Please select a layer.", variant: "destructive" });
        return;
    }

    const isMaskEdit = activeEditTarget === 'mask';
    const targetCanvas = isMaskEdit ? activeLayer?.maskCanvas : activeLayer?.canvas;
    const targetCtx = isMaskEdit ? activeLayer?.maskCtx : activeLayer?.ctx;
    
    if (!targetCtx || !targetCanvas) {
      toast({
        title: "No Layer or Mask Selected",
        description: "Please select or create a layer/mask to draw on.",
        variant: "destructive",
      });
      return;
    }

    const { transform } = activeLayer;
    const { width, height } = targetCanvas;
    
    const localX = Math.floor(startX - transform.x);
    const localY = Math.floor(startY - transform.y);

    const imageData = targetCtx.getImageData(0, 0, width, height);
    const data = imageData.data;

    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = 1;
    tempCanvas.height = 1;
    const tempCtx = tempCanvas.getContext("2d");
    if (!tempCtx) return;
    tempCtx.fillStyle = brush.color;
    tempCtx.fillRect(0, 0, 1, 1);
    const [r, g, b] = tempCtx.getImageData(0, 0, 1, 1).data;
    const fillColor = [r, g, b, Math.floor(brush.opacity * 255)];

    const startNodeOffset = (localY * width + localX) * 4;
    const targetColor = [
      data[startNodeOffset],
      data[startNodeOffset + 1],
      data[startNodeOffset + 2],
      data[startNodeOffset + 3],
    ];

    if (
      targetColor[0] === fillColor[0] &&
      targetColor[1] === fillColor[1] &&
      targetColor[2] === fillColor[2] &&
      targetColor[3] === fillColor[3]
    ) {
      return;
    }

    const colorsMatch = (offset: number) => {
      return (
        data[offset] === targetColor[0] &&
        data[offset + 1] === targetColor[1] &&
        data[offset + 2] === targetColor[2] &&
        data[offset + 3] === targetColor[3]
      );
    };

    const pixelStack: [number, number][] = [[localX, localY]];

    while (pixelStack.length > 0) {
      const [x, y] = pixelStack.pop()!;
      const currentOffset = (y * width + x) * 4;

      if (x < 0 || x >= width || y < 0 || y >= height || !colorsMatch(currentOffset)) {
        continue;
      }

      data[currentOffset] = fillColor[0];
      data[currentOffset + 1] = fillColor[1];
      data[currentOffset + 2] = fillColor[2];
      data[currentOffset + 3] = fillColor[3];

      pixelStack.push([x + 1, y]);
      pixelStack.push([x - 1, y]);
      pixelStack.push([x, y + 1]);
      pixelStack.push([x, y - 1]);
    }

    targetCtx.putImageData(imageData, 0, 0);
    
    if (isMaskEdit) {
        updateLayerMaskData(activeLayerId, targetCanvas.toDataURL());
    } else {
        updateLayerData(activeLayerId, targetCanvas.toDataURL());
    }
  };

  const handleMouseClick = (e: React.MouseEvent) => {
    if (activeTool === "color-picker") {
      const { x, y } = getCanvasCoordinates(e);
      const activeLayer = project.layers.find((l) => l.id === activeLayerId);
      if (activeLayer?.ctx) {
        const { transform } = activeLayer;
        const localX = Math.floor(x - transform.x);
        const localY = Math.floor(y - transform.y);
        const pixelData = activeLayer.ctx.getImageData(localX, localY, 1, 1).data;
        const color = `rgba(${pixelData[0]}, ${pixelData[1]}, ${pixelData[2]}, ${
          pixelData[3] / 255
        })`;
        setBrushColor(color);
        toast({
          title: "Color Picked",
          description: `Set brush color to ${color}`,
        });
      }
    } else if (activeTool === "fill") {
      const { x, y } = getCanvasCoordinates(e);
      floodFill(x, y);
    } else if (activeTool === 'text') {
      const { x, y } = getCanvasCoordinates(e);
      addTextLayer(x, y);
    }
  };

  const drawOnLayer = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    isStart = false
  ) => {
    const activeLayer = project.layers.find((l) => l.id === activeLayerId);
    if (!activeLayer) {
        toast({ title: "No Layer Selected", variant: "destructive" });
        return;
    }
    
    const isMaskEdit = activeEditTarget === 'mask';
    const targetCtx = isMaskEdit ? activeLayer.maskCtx : activeLayer.ctx;

    if (!targetCtx) {
      if (!isDrawing)
        toast({
          title: "No Drawable Target",
          description: "Please select a layer or mask to draw on.",
          variant: "destructive",
        });
      return;
    }

    const { ctx, transform } = {ctx: targetCtx, transform: activeLayer.transform};
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (activeTool === 'eraser' && !isMaskEdit) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = brush.size;
    } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineWidth = brush.size;
        ctx.globalAlpha = brush.opacity;

        if (isMaskEdit && activeTool === 'eraser') {
            ctx.strokeStyle = '#000000'; // Paint black to hide on mask
        } else {
            ctx.strokeStyle = brush.color; // Use selected color
        }
    }

    ctx.beginPath();
    if (isStart) {
      ctx.moveTo(x1 - transform.x, y1 - transform.y);
    } else {
      ctx.moveTo(x1 - transform.x, y1 - transform.y);
    }
    ctx.lineTo(x2 - transform.x, y2 - transform.y);
    ctx.stroke();

    updateLayer(activeLayer.id, { dirty: Date.now() });
  };

  useEffect(() => {
    if (!project.layers.length && containerRef.current) {
      initProject(
        containerRef.current.clientWidth - 200,
        containerRef.current.clientHeight - 200
      );
    }
  }, [project.layers.length, initProject]);

  return (
    <div
      ref={containerRef}
      className="flex-1 w-full h-full overflow-hidden"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onClick={handleMouseClick}
    >
      <canvas
        ref={canvasRef}
        className={cn(
          "w-full h-full",
          isPanning
            ? "cursor-grabbing"
            : activeTool === 'move' && activeLayerId
            ? 'cursor-move'
            : isDrawing || isSelecting
            ? "cursor-crosshair"
            : "cursor-default",
          activeTool === "color-picker" && "cursor-crosshair",
          (activeTool === "brush" || activeTool === "eraser" || activeTool === "fill") &&
            "cursor-crosshair",
          activeTool === 'text' && 'cursor-text'
        )}
      />
    </div>
  );
}
