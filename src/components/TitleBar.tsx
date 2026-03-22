import { useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import TrafficLights from "./TrafficLights";

interface TitleBarProps {
  title: string;
  visible: boolean;
}

function TitleBar({ title, visible }: TitleBarProps) {
  const [isHovering, setIsHovering] = useState(false);

  const handleMouseDown = async (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest(".traffic-lights")) {
      return;
    }
    const appWindow = getCurrentWindow();
    await appWindow.startDragging();
  };

  const handleDoubleClick = async () => {
    const appWindow = getCurrentWindow();
    const isMaximized = await appWindow.isMaximized();
    if (isMaximized) {
      await appWindow.unmaximize();
    } else {
      await appWindow.maximize();
    }
  };

  // 沉浸式：完全透明不可见，只在鼠标悬停顶部区域时显示
  const showTitleBar = visible || isHovering;

  return (
    <div
      className={`title-bar-transition h-10 flex items-center px-4 select-none z-20 ${
        showTitleBar ? "opacity-100" : "opacity-0 pointer-events-none"
      }`}
      style={
        {
          "--webkit-app-region": "drag",
          background: "transparent",
          position: "absolute" as const,
          top: 0,
          left: 0,
          right: 0,
        } as React.CSSProperties
      }
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      <div
        className="traffic-lights flex items-center gap-2"
        style={{ "--webkit-app-region": "no-drag" } as React.CSSProperties}
      >
        <TrafficLights />
      </div>
      <div className="flex-1 text-center text-white text-sm font-medium truncate">
        {title}
      </div>
      <div className="w-14" />
    </div>
  );
}

export default TitleBar;