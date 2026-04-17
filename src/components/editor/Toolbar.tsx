"use client";

import React from "react";
import { useEditorStore } from "@/lib/state";
import { Button } from "@/components/ui/button";
import {
  Paintbrush,
  Eraser,
  RectangleVertical,
  Move,
  Droplet,
  Sparkles,
  Lasso,
  PaintBucket,
  Type,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Tool } from "@/lib/types";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import { useToast } from "@/hooks/use-toast";

const tools: { name: Tool; icon: React.ElementType }[] = [
  { name: "move", icon: Move },
  { name: "brush", icon: Paintbrush },
  { name: "eraser", icon: Eraser },
  { name: "selection", icon: RectangleVertical },
  { name: "lasso", icon: Lasso },
  { name: "fill", icon: PaintBucket },
  { name: "text", icon: Type },
  { name: "color-picker", icon: Droplet },
];

export default function Toolbar() {
  const { activeTool, setActiveTool, openGenerativeFill, selection } = useEditorStore();
  const { toast } = useToast();

  const handleGenFillClick = () => {
    if (selection) {
      openGenerativeFill();
    } else {
      toast({
        title: "No Selection",
        description: "Please make a selection before using Generative Fill.",
        variant: "destructive"
      });
    }
  }

  return (
    <aside className="flex flex-col items-center gap-2 border-r bg-card p-2">
      <TooltipProvider>
        {tools.map((tool) => (
          <Tooltip key={tool.name}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "h-10 w-10",
                  activeTool === tool.name && "bg-primary/20 text-primary"
                )}
                onClick={() => setActiveTool(tool.name)}
              >
                <tool.icon className="h-5 w-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p className="capitalize">{tool.name.replace("-", " ")}</p>
            </TooltipContent>
          </Tooltip>
        ))}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-10 w-10 text-purple-400 hover:text-purple-300"
              onClick={handleGenFillClick}
            >
              <Sparkles className="h-5 w-5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">
            <p>Generative Fill</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </aside>
  );
}
