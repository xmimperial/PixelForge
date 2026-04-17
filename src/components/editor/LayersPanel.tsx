"use client";

import React, { useState } from "react";
import { useEditorStore } from "@/lib/state";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Eye, EyeOff, SlidersHorizontal, Type } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import Image from "next/image";

const LayerMaskIcon = () => (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path fillRule="evenodd" clipRule="evenodd" d="M10 18C14.4183 18 18 14.4183 18 10C18 5.58172 14.4183 2 10 2C5.58172 2 2 5.58172 2 10C2 14.4183 5.58172 18 10 18ZM10 16C13.3137 16 16 13.3137 16 10C16 6.68629 13.3137 4 10 4C6.68629 4 4 6.68629 4 10C4 13.3137 6.68629 16 10 16Z" fill="currentColor"/>
    </svg>
)

export default function LayersPanel() {
  const {
    project,
    activeLayerId,
    activeEditTarget,
    setActiveLayerId,
    setActiveEditTarget,
    addLayer,
    addLayerMask,
    removeLayer,
    setLayerVisibility,
    addAdjustmentLayer,
    reorderLayers,
  } = useEditorStore();

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, toIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === toIndex) {
        setDraggedIndex(null);
        return;
    };
    reorderLayers(draggedIndex, toIndex);
    setDraggedIndex(null);
  };
  
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  return (
    <div className="flex flex-col flex-1">
      <div className="flex items-center justify-between p-2 border-b">
        <h2 className="text-lg font-semibold">Layers</h2>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={() => addLayer()}>
            <Plus className="h-5 w-5" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <SlidersHorizontal className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem
                onClick={() =>
                  addAdjustmentLayer({
                    type: "brightness-contrast",
                    settings: { brightness: 0, contrast: 0 },
                  })
                }
              >
                Brightness/Contrast
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  addAdjustmentLayer({
                    type: "gaussian-blur",
                    settings: { radius: 5 },
                  })
                }
              >
                Gaussian Blur
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => activeLayerId && addLayerMask(activeLayerId)}
            disabled={!activeLayerId || project.layers.find(l => l.id === activeLayerId)?.type === 'adjustment'}
            >
            <LayerMaskIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => activeLayerId && removeLayer(activeLayerId)}
            disabled={!activeLayerId}
          >
            <Trash2 className="h-5 w-5" />
          </Button>
        </div>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1" onDragOver={handleDragOver}>
          {project.layers.map((layer, index) => (
            <div
              key={layer.id}
              draggable
              onDragStart={(e) => handleDragStart(e, index)}
              onDrop={(e) => handleDrop(e, index)}
              className={cn(
                "flex items-center gap-2 p-2 rounded-md cursor-grab active:cursor-grabbing hover:bg-muted/50",
                activeLayerId === layer.id && "bg-muted",
                draggedIndex === index && "opacity-30"
              )}
              onClick={() => setActiveLayerId(layer.id)}
            >
              <div className="flex gap-1 select-none">
                <div
                    className={cn(
                        "w-10 h-10 bg-card border rounded-sm overflow-hidden flex items-center justify-center relative",
                        activeLayerId === layer.id && activeEditTarget === 'layer' && "border-primary ring-2 ring-primary"
                    )}
                    onClick={(e) => { e.stopPropagation(); setActiveLayerId(layer.id); setActiveEditTarget('layer');}}
                 >
                    <div
                        className="absolute inset-0"
                        style={{
                            backgroundColor: '#2a262d',
                            backgroundImage:
                            'linear-gradient(45deg, #1e1a21 25%, transparent 25%), linear-gradient(-45deg, #1e1a21 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e1a21 75%), linear-gradient(-45deg, transparent 75%, #1e1a21 75%)',
                            backgroundSize: '8px 8px',
                            backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0px',
                        }}
                    />
                    <div className="relative w-full h-full flex items-center justify-center">
                        {layer.type === "adjustment" ? (
                        <SlidersHorizontal className="h-5 w-5 text-muted-foreground" />
                        ) : layer.type === "text" ? (
                        <Type className="h-5 w-5 text-muted-foreground" />
                        ) : typeof layer.data === "string" && layer.data ? (
                        <Image
                            src={layer.data}
                            alt={layer.name}
                            width={40}
                            height={40}
                            className="object-contain"
                        />
                        ) : null}
                    </div>
                </div>

                {layer.mask && layer.type !== 'adjustment' && (
                  <div
                    className={cn(
                        "w-10 h-10 bg-card border rounded-sm overflow-hidden flex items-center justify-center relative",
                        activeLayerId === layer.id && activeEditTarget === 'mask' && "border-primary ring-2 ring-primary"
                    )}
                    onClick={(e) => { e.stopPropagation(); setActiveLayerId(layer.id); setActiveEditTarget('mask');}}
                   >
                     <Image
                          src={layer.mask}
                          alt={`${layer.name} mask`}
                          width={40}
                          height={40}
                          className="object-contain"
                      />
                  </div>
                )}
              </div>

              <span className="flex-1 truncate text-sm select-none">{layer.name}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={(e) => {
                  e.stopPropagation();
                  setLayerVisibility(layer.id, !layer.visible);
                }}
              >
                {layer.visible ? (
                  <Eye className="h-4 w-4" />
                ) : (
                  <EyeOff className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
