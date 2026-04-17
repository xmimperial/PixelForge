"use client";

import React, { useEffect, useState } from "react";
import { useEditorStore } from "@/lib/state";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { BlendMode } from "@/lib/types";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Loader2, Sparkles } from "lucide-react";
import { removeBackgroundImage } from "@/ai/flows/ai-background-removal";
import { useToast } from "@/hooks/use-toast";

const blendModes: BlendMode[] = [
  "normal", "multiply", "screen", "overlay", "darken", "lighten",
  "color-dodge", "color-burn", "hard-light", "soft-light", "difference",
  "exclusion", "hue", "saturation", "color", "luminosity"
];

export default function PropertiesPanel() {
  const {
    activeTool,
    brush,
    setBrushSize,
    setBrushColor,
    setBrushOpacity,
    activeLayerId,
    project,
    updateLayer,
    updateLayerData,
    updateAdjustment,
    updateTextLayer,
    commitTextLayerUpdate,
  } = useEditorStore();

  const activeLayer = project.layers.find((l) => l.id === activeLayerId);

  const [localOpacity, setLocalOpacity] = useState(activeLayer?.opacity ?? 1);
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (activeLayer) {
      setLocalOpacity(activeLayer.opacity);
    }
  }, [activeLayerId, activeLayer?.opacity]);

  const handleOpacityChange = (value: number[]) => {
    setLocalOpacity(value[0]);
    if (activeLayerId) {
      updateLayer(activeLayerId, { opacity: value[0] });
    }
  };

  const handleOpacityCommit = (value: number[]) => {
    if (activeLayerId) {
      useEditorStore.getState().addToHistory(useEditorStore.getState().project);
    }
  };

  const handleBlendModeChange = (value: BlendMode) => {
    if (activeLayerId) {
      updateLayer(activeLayerId, { blendMode: value });
      useEditorStore.getState().addToHistory(useEditorStore.getState().project);
    }
  };

  const handleAdjustmentChange = (props: Record<string, number>) => {
    if (activeLayer?.type === 'adjustment' && activeLayerId) {
      updateAdjustment(activeLayerId, props);
    }
  };
  
  const handleTextPropertyChange = (props: Record<string, any>) => {
     if (activeLayerId) {
      updateTextLayer(activeLayerId, props);
    }
  }

  const handleTextCommit = () => {
    if(activeLayerId) {
        commitTextLayerUpdate(activeLayerId);
    }
  }

  const handleRemoveBackground = async () => {
    if (!activeLayer || activeLayer.type !== 'image' || !activeLayer.data) {
        toast({
            title: "Invalid layer",
            description: "Please select an image layer with content.",
            variant: "destructive",
        });
        return;
    }

    setIsRemovingBg(true);
    try {
        const result = await removeBackgroundImage({ imageDataUri: activeLayer.data });
        if (result.processedImageDataUri) {
            updateLayerData(activeLayer.id, result.processedImageDataUri);
            toast({
                title: "Background Removed",
                description: "The AI has removed the background from your layer.",
            });
        } else {
            throw new Error("The AI did not return an image.");
        }
    } catch (error) {
        console.error(error);
        toast({
            title: "Background Removal Failed",
            description: error instanceof Error ? error.message : "An unknown error occurred.",
            variant: "destructive",
        });
    } finally {
        setIsRemovingBg(false);
    }
  };

  const renderBrushProperties = () => (
    <div className="space-y-4">
      <div>
        <Label htmlFor="brush-size">Brush Size: {brush.size.toFixed(0)}</Label>
        <Slider
          id="brush-size"
          min={1}
          max={200}
          step={1}
          value={[brush.size]}
          onValueChange={(value) => setBrushSize(value[0])}
        />
      </div>
      <div>
        <Label htmlFor="brush-opacity">Brush Opacity: {(brush.opacity * 100).toFixed(0)}%</Label>
        <Slider
          id="brush-opacity"
          min={0}
          max={1}
          step={0.01}
          value={[brush.opacity]}
          onValueChange={(value) => setBrushOpacity(value[0])}
        />
      </div>
      <div>
        <Label htmlFor="brush-color">Brush Color</Label>
        <div className="relative">
          <Input
            id="brush-color"
            type="color"
            value={brush.color}
            onChange={(e) => setBrushColor(e.target.value)}
            className="p-0 h-10 w-full"
          />
        </div>
      </div>
    </div>
  );

  const renderLayerProperties = () => {
    if (!activeLayer) return null;
    return (
      <div className="space-y-4">
        <div>
          <Label>Opacity: {(localOpacity * 100).toFixed(0)}%</Label>
          <Slider
            min={0}
            max={1}
            step={0.01}
            value={[localOpacity]}
            onValueChange={handleOpacityChange}
            onValueCommit={handleOpacityCommit}
          />
        </div>
        <div>
          <Label>Blend Mode</Label>
          <Select
            value={activeLayer.blendMode}
            onValueChange={handleBlendModeChange}
          >
            <SelectTrigger>
              <SelectValue placeholder="Blend mode" />
            </SelectTrigger>
            <SelectContent>
              {blendModes.map((mode) => (
                <SelectItem key={mode} value={mode} className="capitalize">
                  {mode.replace("-", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    );
  };
  
  const renderAdjustmentProperties = () => {
    if (!activeLayer || activeLayer.type !== 'adjustment' || !activeLayer.adjustment) return null;

    const { type, settings } = activeLayer.adjustment;

    if (type === 'brightness-contrast') {
      return (
        <div className="space-y-4">
          <div>
            <Label>Brightness: {settings.brightness?.toFixed(0) ?? 0}</Label>
            <Slider
              min={-100}
              max={100}
              step={1}
              value={[settings.brightness ?? 0]}
              onValueChange={(value) => handleAdjustmentChange({ brightness: value[0] })}
              onValueCommit={() => useEditorStore.getState().addToHistory(useEditorStore.getState().project)}
            />
          </div>
          <div>
            <Label>Contrast: {settings.contrast?.toFixed(0) ?? 0}</Label>
            <Slider
              min={-100}
              max={100}
              step={1}
              value={[settings.contrast ?? 0]}
              onValueChange={(value) => handleAdjustmentChange({ contrast: value[0] })}
              onValueCommit={() => useEditorStore.getState().addToHistory(useEditorStore.getState().project)}
            />
          </div>
        </div>
      );
    }

    if (type === 'gaussian-blur') {
      return (
        <div className="space-y-4">
          <div>
            <Label>Radius: {settings.radius?.toFixed(1) ?? 0}px</Label>
            <Slider
              min={0}
              max={50}
              step={0.1}
              value={[settings.radius ?? 0]}
              onValueChange={(value) => handleAdjustmentChange({ radius: value[0] })}
              onValueCommit={() => useEditorStore.getState().addToHistory(useEditorStore.getState().project)}
            />
          </div>
        </div>
      );
    }
    
    return null;
  };
  
  const renderTextProperties = () => {
    if (!activeLayer || activeLayer.type !== 'text' || !activeLayer.textData) return null;
    const { textData } = activeLayer;
    return (
      <div className="space-y-4">
        <div>
          <Label htmlFor="text-content">Content</Label>
          <Textarea
            id="text-content"
            value={textData.content}
            onChange={(e) => handleTextPropertyChange({ content: e.target.value })}
            onBlur={handleTextCommit}
          />
        </div>
        <div>
          <Label htmlFor="font-size">Font Size: {textData.fontSize.toFixed(0)}</Label>
          <Slider
            id="font-size"
            min={1}
            max={500}
            step={1}
            value={[textData.fontSize]}
            onValueChange={(value) => handleTextPropertyChange({ fontSize: value[0] })}
            onValueCommit={handleTextCommit}
          />
        </div>
        <div>
          <Label htmlFor="text-color">Color</Label>
          <Input
            id="text-color"
            type="color"
            value={textData.color}
            onChange={(e) => handleTextPropertyChange({ color: e.target.value })}
            onBlur={handleTextCommit}
            className="p-0 h-10 w-full"
          />
        </div>
      </div>
    );
  };

  const showBrushProps = activeTool === 'brush' || activeTool === 'eraser';

  return (
    <div className="p-4 border-b">
      <h2 className="text-lg font-semibold mb-4">Properties</h2>
      
      {showBrushProps && (
        <>
          {renderBrushProperties()}
          <Separator className="my-4" />
        </>
      )}
      
      {activeLayer ? (
        <div className="space-y-4">
          {activeLayer.type === 'text' && renderTextProperties()}
          {activeLayer.type === 'adjustment' && renderAdjustmentProperties()}
          
          {(activeLayer.type === 'text' || activeLayer.type === 'adjustment') && (
            <Separator className="my-4" />
          )}

          {renderLayerProperties()}
          
          {activeLayer.type === 'image' && (
            <>
              <Separator className="my-4" />
              <div className="space-y-2">
                <Label>AI Actions</Label>
                <Button onClick={handleRemoveBackground} disabled={isRemovingBg} className="w-full">
                    {isRemovingBg ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                    Remove Background
                </Button>
              </div>
            </>
          )}
        </div>
      ) : !showBrushProps ? (
        <p className="text-sm text-muted-foreground">Select a layer or a tool to see properties.</p>
      ) : null}
    </div>
  );
}
