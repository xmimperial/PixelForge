"use client";

import React, { useState } from "react";
import { useEditorStore } from "@/lib/state";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { aiGenerativeFill } from "@/ai/flows/ai-generative-fill";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

export default function GenerativeFillDialog() {
  const {
    isGenerativeFillOpen,
    closeGenerativeFill,
    selection,
    activeLayerId,
    project,
    updateLayerData,
  } = useEditorStore();
  const [prompt, setPrompt] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleGenerate = async () => {
    if (!selection || !activeLayerId) {
      toast({
        title: "Error",
        description: "No active layer or selection found.",
        variant: "destructive",
      });
      return;
    }

    const activeLayer = project.layers.find((l) => l.id === activeLayerId);
    if (!activeLayer || !activeLayer.canvas) {
      toast({
        title: "Error",
        description: "Active layer canvas not found.",
        variant: "destructive",
      });
      return;
    }
    
    setIsLoading(true);
    try {
      // Create a temporary canvas with the masked area
      const tempCanvas = document.createElement("canvas");
      tempCanvas.width = activeLayer.canvas.width;
      tempCanvas.height = activeLayer.canvas.height;
      const tempCtx = tempCanvas.getContext("2d");

      if (!tempCtx) {
        throw new Error("Could not create temporary canvas context.");
      }

      // Draw the original image
      tempCtx.drawImage(activeLayer.canvas, 0, 0);
      
      // Clear the selected area to create transparency (the mask)
      if (selection.path && selection.path.length > 1) {
        const path2D = new Path2D();
        path2D.moveTo(selection.path[0].x, selection.path[0].y);
        for (let i = 1; i < selection.path.length; i++) {
          path2D.lineTo(selection.path[i].x, selection.path[i].y);
        }
        path2D.closePath();
        
        tempCtx.save();
        tempCtx.clip(path2D);
        tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
        tempCtx.restore();
      } else if (selection) {
        tempCtx.clearRect(selection.x, selection.y, selection.width, selection.height);
      }

      const imageWithSelectionDataUri = tempCanvas.toDataURL();

      const result = await aiGenerativeFill({
        imageWithSelectionDataUri,
        description: prompt,
      });

      if (result.filledImageDataUri) {
        const filledImage = new Image();
        filledImage.onload = () => {
          // Create a new canvas to composite the result
          const finalCanvas = document.createElement('canvas');
          finalCanvas.width = activeLayer.canvas.width;
          finalCanvas.height = activeLayer.canvas.height;
          const finalCtx = finalCanvas.getContext('2d');

          if(finalCtx){
             // Draw original image
             finalCtx.drawImage(activeLayer.canvas, 0, 0);
             // Draw the filled portion on top
             finalCtx.drawImage(filledImage, 0, 0);

             updateLayerData(activeLayerId, finalCanvas.toDataURL());
             toast({
              title: "Generative Fill Complete",
              description: "The selected area has been filled.",
            });
            closeGenerativeFill();
          }
        };
        filledImage.src = result.filledImageDataUri;
      } else {
        throw new Error("Generative fill did not return an image.");
      }
    } catch (error) {
      console.error(error);
      toast({
        title: "Generative Fill Failed",
        description:
          error instanceof Error ? error.message : "An unknown error occurred.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setPrompt("");
    }
  };

  return (
    <Dialog open={isGenerativeFillOpen} onOpenChange={closeGenerativeFill}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Generative Fill</DialogTitle>
          <DialogDescription>
            Describe what you want to generate in the selected area.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="gen-fill-prompt">Prompt</Label>
          <Input
            id="gen-fill-prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g., a majestic mountain range"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={closeGenerativeFill} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleGenerate} disabled={!prompt || isLoading}>
            {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Generate
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
