# Thumbnail Studio · v5.2

Thumbnail Studio is a local 2D compositor opened from **Export → PNG frame** in Animation Studio. The clean rendered frame is inserted as an editable source-image layer; thumbnail edits do not alter the original 3D scene.

## Canvas and output

Choose 1280×720, 1920×1080, 3840×2160, 1080×1920, 1080×1080 or 2560×1080. For other sizes, select **Custom size**, enter even or odd whole-number dimensions from 64 to 4096, then choose **Resize**. Resize preserves layer coordinates and clips any portions outside the new bounds. Canvas background can be transparent, solid or a two-color diagonal gradient.

The displayed canvas is capped at 1600 pixels on its longest side for responsive preview. PNG/JPEG exports are rendered at the document's actual dimensions. Large documents and many layers consume memory; on Chromebooks, begin with 1280×720 and export 4K only if the browser has sufficient memory.

## Layers

The layer list is a real bottom-to-top render stack. Each row can show/hide, lock/unlock, duplicate, delete and move a layer forward/back. Drag a row to reorder it. Rename, position, size, rotation and opacity are available in the inspector. Supported layer types are images, editable text and filled rectangle/ellipse shapes. Images (including the captured scene) stay as embedded data in the project; there are no remote asset links.

Text includes locally available system fonts, size, weight, alignment, color, outline and drop shadow. Image layers include brightness, contrast, saturation, blur and glow settings. These are stored as editable properties rather than baked into source image data.

## Masks and project files

Select an image layer, choose **Mask brush**, and drag to erase portions non-destructively. The mask is stored as editable alpha-erasure strokes, so reopening the project retains the mask and the original embedded image. **Clear layer mask** restores masked pixels. Mask editing is available on image layers only; text and shapes cannot currently be masked.

- **Save local / Open local** stores the editable document in this browser's localStorage. Browser storage quota varies; large projects may not fit.
- **Save project file / Open project file** downloads or opens a versioned `.bthumb.json` containing layer settings and embedded image data. This portable file works across projects/devices. Legacy v1 browser-local thumbnail documents are accepted by the local-open migration.
- **PNG** preserves transparency; **Export JPG** flattens transparent areas to the browser's default black background and uses the adjustable JPEG quality slider.

Projects are limited to 500 layers, 32 MB per imported image, 80 MiB of aggregate encoded image data, 100,000 mask points and 95 MiB total portable JSON. Files larger than the limits are rejected with a status message instead of silently omitting image data.

## Shortcuts and current limits

- **Ctrl/Cmd+Z** undo; **Ctrl/Cmd+Shift+Z** or **Ctrl/Cmd+Y** redo.
- **Delete** removes the selected unlocked layer.
- Drag on the canvas with **Move** selected to move the topmost unlocked layer under the pointer.
- Use **Mask brush** to erase non-destructively from a selected image source.

This is a lightweight compositor, not a full Photoshop replacement. Crop/selection/lasso, painting/color-picker tools, groups, blend modes, text gradients, advanced character silhouette extraction, broad adjustment layers, layer effects beyond the controls listed above, bundled font packages, reusable saved templates, and automatic embedding in the main 3D production file are not implemented. Save a `.bthumb.json` alongside the production project for portability. JPEG/PNG browser-export and actual final pixels require a supported browser and were not verified in this environment when Playwright Chromium was unavailable.
