import { getCurrentWindow } from "@tauri-apps/api/window";

function TrafficLights() {
  const handleClose = async () => {
    const appWindow = getCurrentWindow();
    await appWindow.close();
  };

  const handleMinimize = async () => {
    const appWindow = getCurrentWindow();
    await appWindow.minimize();
  };

  const handleMaximize = async () => {
    const appWindow = getCurrentWindow();
    const isMaximized = await appWindow.isMaximized();
    if (isMaximized) {
      await appWindow.unmaximize();
    } else {
      await appWindow.maximize();
    }
  };

  return (
    <>
      <button
        onClick={handleClose}
        className="w-3 h-3 rounded-full bg-macos-red hover:brightness-90 focus:outline-none transition-all"
        aria-label="Close"
      />
      <button
        onClick={handleMinimize}
        className="w-3 h-3 rounded-full bg-macos-yellow hover:brightness-90 focus:outline-none transition-all"
        aria-label="Minimize"
      />
      <button
        onClick={handleMaximize}
        className="w-3 h-3 rounded-full bg-macos-green hover:brightness-90 focus:outline-none transition-all"
        aria-label="Maximize"
      />
    </>
  );
}

export default TrafficLights;