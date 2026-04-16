"use client";

import React, { useRef } from "react";
import { useEditorStore } from "@/lib/state";
import { Button } from "@/components/ui/button";
import {
  FileUp,
  FileDown,
  Undo,
  Redo,
  Sparkles,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";

export default function Header() {
  const { initProject, project, undo, redo, historyIndex, history } = useEditorStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          initProject(img.width, img.height, img);
          toast({
            title: "Image Imported",
            description: `Started new project with ${file.name}.`,
          });
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    }
    // Reset file input to allow importing the same file again
    if(fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleExport = () => {
    const { width, height, layers } = project;
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = width;
    exportCanvas.height = height;
    const ctx = exportCanvas.getContext("2d");

    if (ctx) {
      // Draw layers in reverse order (bottom to top)
      [...layers].reverse().forEach((layer) => {
        if (layer.visible && layer.canvas) {
          ctx.globalAlpha = layer.opacity;
          ctx.globalCompositeOperation = layer.blendMode;
          ctx.drawImage(layer.canvas, 0, 0);
        }
      });

      const link = document.createElement("a");
      link.download = `${project.name}.png`;
      link.href = exportCanvas.toDataURL("image/png");
      link.click();

      toast({
        title: "Export Successful",
        description: "Your image has been downloaded.",
      });
    } else {
        toast({
            title: "Export Failed",
            description: "Could not create image for export.",
            variant: "destructive"
        })
    }
  };

  return (
    <header className="flex h-14 items-center gap-2 border-b bg-card px-4">
      <div className="flex items-center gap-1">
        <Sparkles className="h-6 w-6 text-primary" />
        <h1 className="text-lg font-bold">PixelForge</h1>
      </div>
      <div className="flex items-center gap-2 ml-auto">
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => fileInputRef.current?.click()}
                    >
                        <FileUp className="h-5 w-5" />
                    </Button>
                </TooltipTrigger>
                <TooltipContent>Import Image</TooltipContent>
            </Tooltip>
        </TooltipProvider>

        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept="image/png, image/jpeg"
          onChange={handleImport}
        />

        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" onClick={handleExport}>
                        <FileDown className="h-5 w-5" />
                    </Button>
                </TooltipTrigger>
                <TooltipContent>Export as PNG</TooltipContent>
            </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" onClick={undo} disabled={historyIndex <= 0}>
                        <Undo className="h-5 w-5" />
                    </Button>
                </TooltipTrigger>
                <TooltipContent>Undo</TooltipContent>
            </Tooltip>
        </TooltipProvider>
        
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" onClick={redo} disabled={historyIndex >= history.length - 1}>
                        <Redo className="h-5 w-5" />
                    </Button>
                </TooltipTrigger>
                <TooltipContent>Redo</TooltipContent>
            </Tooltip>
        </TooltipProvider>
      </div>
    </header>
  );
}
