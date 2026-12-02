(() => {
  "use strict";

  const initialized = new WeakSet();
  const appliedStyles = new WeakMap();
  const labelColor = "#172554";
  const labelBackground = "#f8fafc";

  const setImportant = (element, property, value) => {
    let properties = appliedStyles.get(element);
    if (!properties) {
      properties = new Map();
      appliedStyles.set(element, properties);
    }

    const applied = properties.get(property);
    if (
      applied &&
      applied.value === value &&
      element.style.getPropertyValue(property) === applied.current &&
      element.style.getPropertyPriority(property) === "important"
    ) {
      return;
    }

    element.style.setProperty(property, value, "important");
    properties.set(property, {
      value,
      current: element.style.getPropertyValue(property),
    });
  };

  const styleDiagram = (svg) => {
    svg.querySelectorAll(".node").forEach((node) => {
      if (svg.classList.contains("erDiagram")) {
        node.querySelectorAll("rect, polygon, circle, ellipse, path").forEach(
          (shape) => {
            const isUnfilledPath =
              shape.tagName.toLowerCase() === "path" &&
              (shape.getAttribute("fill") || shape.style.getPropertyValue("fill")) ===
                "none";
            if (!isUnfilledPath) {
              setImportant(shape, "fill", labelBackground);
            }
          },
        );
      }

      node
        .querySelectorAll(
          "foreignObject, foreignObject div, .nodeLabel, .nodeLabel *",
        )
        .forEach((label) => {
          setImportant(label, "background-color", "transparent");
        });
      node
        .querySelectorAll(".label, .nodeLabel, .nodeLabel *")
        .forEach((label) => {
          setImportant(label, "color", labelColor);
        });
      node.querySelectorAll("text, tspan").forEach((label) => {
        setImportant(label, "fill", labelColor);
        setImportant(label, "color", labelColor);
      });
    });

    svg.querySelectorAll("a, a *").forEach((link) => {
      setImportant(link, "color", labelColor);
      if (link.matches("text, tspan")) {
        setImportant(link, "fill", labelColor);
      }
    });
    svg.querySelectorAll(".edgeLabel, .edgeLabel *").forEach((label) => {
      setImportant(label, "color", labelColor);
    });
    svg
      .querySelectorAll(".edgeLabel rect, .labelBkg, .relationshipLabelBox")
      .forEach((background) => {
        setImportant(background, "fill", labelBackground);
        setImportant(background, "background-color", labelBackground);
      });
    svg.querySelectorAll(".edgeLabel text, .edgeLabel tspan").forEach((label) => {
      setImportant(label, "fill", labelColor);
    });
  };

  const enhance = (panel) => {
    if (initialized.has(panel)) return;
    initialized.add(panel);

    const toolbar = panel.querySelector(".diagram-toolbar");
    const viewport = panel.querySelector(".diagram-viewport");
    if (!toolbar || !viewport) return;

    const state = { svg: null, scale: 1, x: 0, y: 0, drag: null };
    const applyTransform = () => {
      if (!state.svg) return;
      const transform = `translate(${state.x}px, ${state.y}px) scale(${state.scale})`;
      if (state.svg.style.transform !== transform) {
        state.svg.style.transform = transform;
      }
    };
    const attachSvg = () => {
      const svg = viewport.querySelector("svg");
      if (!svg || svg.closest(".diagram-toolbar")) return;
      state.svg = svg;
      panel.querySelectorAll("pre.mermaid").forEach((source) => {
        source.hidden = true;
      });
      styleDiagram(svg);
      applyTransform();
    };

    toolbar.querySelectorAll("[data-diagram-action]").forEach((control) => {
      control.addEventListener("click", () => {
        switch (control.dataset.diagramAction) {
          case "zoom-in":
            state.scale = Math.min(4, state.scale * 1.2);
            applyTransform();
            break;
          case "zoom-out":
            state.scale = Math.max(0.35, state.scale / 1.2);
            applyTransform();
            break;
          case "reset":
            state.scale = 1;
            state.x = 0;
            state.y = 0;
            applyTransform();
            break;
          case "fullscreen":
            if (panel.requestFullscreen) panel.requestFullscreen();
            break;
          default:
            break;
        }
      });
    });

    viewport.addEventListener(
      "wheel",
      (event) => {
        event.preventDefault();
        state.scale = Math.max(
          0.35,
          Math.min(4, state.scale * (event.deltaY < 0 ? 1.1 : 0.9)),
        );
        applyTransform();
      },
      { passive: false },
    );
    viewport.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || event.target.closest("a")) return;
      state.drag = {
        x: event.clientX,
        y: event.clientY,
        originX: state.x,
        originY: state.y,
      };
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add("is-panning");
    });
    viewport.addEventListener("pointermove", (event) => {
      if (!state.drag) return;
      state.x = state.drag.originX + event.clientX - state.drag.x;
      state.y = state.drag.originY + event.clientY - state.drag.y;
      applyTransform();
    });
    const finishPan = () => {
      state.drag = null;
      viewport.classList.remove("is-panning");
    };
    viewport.addEventListener("pointerup", finishPan);
    viewport.addEventListener("pointercancel", finishPan);

    attachSvg();
    new MutationObserver(attachSvg).observe(panel, {
      attributes: true,
      attributeFilter: ["class", "style"],
      childList: true,
      subtree: true,
    });
  };

  const scan = (root) => {
    if (root instanceof Element && root.matches(".diagram-panel")) enhance(root);
    root.querySelectorAll?.(".diagram-panel").forEach(enhance);
  };

  const start = () => {
    scan(document);
    new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node instanceof Element) scan(node);
        });
      });
    }).observe(document.documentElement, { childList: true, subtree: true });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
