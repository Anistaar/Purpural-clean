import { SceneApp } from "./scene";
import { LibraryStore } from "./library/store";
import { LibraryUI } from "./library/ui";
import { WorldVis } from "./vis/world";

const mount = document.getElementById("app") as HTMLDivElement;

(async () => {
  const sceneApp = new SceneApp(mount);
  await sceneApp.init();

  const store = new LibraryStore();
  new LibraryUI(store);

  const world = new WorldVis(
    sceneApp.getScene(),
    sceneApp.getCamera(),
    sceneApp.getCanvas(),
    store,
    {
      highlightMode: "scale",
      highlightScale: 1.04,
      onSelect: (id) => {
        const el = document.querySelector(`.lib-item[data-id="${id}"]`) as HTMLDivElement | null;
        if (el) el.click();
      }
    }
  );
  await world.load();

  store.events.on(e => {
    if (e.type === "book-updated") world.highlight(e.book.id);
  });
})();
