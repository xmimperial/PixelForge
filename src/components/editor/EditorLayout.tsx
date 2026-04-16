"use client";

import React from "react";
import Header from "./Header";
import Toolbar from "./Toolbar";
import PropertiesPanel from "./PropertiesPanel";
import LayersPanel from "./LayersPanel";
import Canvas from "./Canvas";
import GenerativeFillDialog from "./GenerativeFillDialog";

export default function EditorLayout() {
  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <Toolbar />
        <main className="flex-1 flex flex-col relative bg-card/50">
          <Canvas />
        </main>
        <div className="w-64 bg-card flex flex-col">
          <PropertiesPanel />
          <LayersPanel />
        </div>
      </div>
      <GenerativeFillDialog />
    </div>
  );
}
