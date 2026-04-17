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
  Save,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";

export default function Header() {
  const {
    initProject,
    project,
    undo,
    redo,
    historyIndex,
    history,
    addLayer,
    setProject,
  } = useEditorStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.type === "application/json") {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const projectData = JSON.parse(e.target?.result as string);
            setProject(projectData);
            toast({
              title: "Project Loaded",
              description: `Successfully loaded ${file.name}.`,
            });
          } catch (error) {
            toast({
              title: "Failed to load project",
              description: "The selected file is not a valid project file.",
              variant: "destructive",
            });
          }
        };
        reader.readAsText(file);
      } else if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const img = new Image();
          img.onload = () => {
            if (project.layers.length > 0) {
              addLayer(img, file.name);
              toast({
                title: "Image Added",
                description: `Added ${file.name} as a new layer.`,
              });
            } else {
              initProject(img.width, img.height, img);
              toast({
                title: "Image Imported",
                description: `Started new project with ${file.name}.`,
              });
            }
          };
          img.src = e.target?.result as string;
        };
        reader.readAsDataURL(file);
      } else {
        toast({
          title: "Unsupported file type",
          description: "Please select an image or a .json project file.",
          variant: "destructive",
        });
      }
    }
    // Reset file input to allow importing the same file again
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSaveProject = () => {
    const projectState = useEditorStore.getState().project;
    const serializableProject = JSON.parse(
      JSON.stringify(projectState, (key, value) => {
        if (
          key === "canvas" ||
          key === "ctx" ||
          key === "maskCanvas" ||
          key === "maskCtx"
        ) {
          return undefined;
        }
        return value;
      })
    );

    const dataStr =
      "data:text/json;charset=utf-8," +
      encodeURIComponent(JSON.stringify(serializableProject, null, 2));
    const downloadAnchorNode = document.createElement("a");
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `${project.name}.json`);
    document.body.appendChild(downloadAnchorNode); // required for firefox
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
    toast({
      title: "Project Saved",
      description: "Your project has been saved locally.",
    });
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
        variant: "destructive",
      });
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
              <Button variant="ghost" size="icon" onClick={handleSaveProject}>
                <Save className="h-5 w-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Save Project</TooltipContent>
          </Tooltip>
        </TooltipProvider>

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
            <TooltipContent>Import Image or Project</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept="image/png, image/jpeg, .json"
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
              <Button
                variant="ghost"
                size="icon"
                onClick={undo}
                disabled={historyIndex <= 0}
              >
                <Undo className="h-5 w-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Undo</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={redo}
                disabled={historyIndex >= history.length - 1}
              >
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
