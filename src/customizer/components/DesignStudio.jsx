import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import StudioShell from "./studio/StudioShell.jsx";
import StudioAppBar from "./studio/StudioAppBar.jsx";
import StudioCanvas from "./studio/StudioCanvas.jsx";
import StudioStatusBar from "./studio/StudioStatusBar.jsx";
import StudioInspector from "./studio/StudioInspector.jsx";
import StudioSheet from "./studio/StudioSheet.jsx";
import { MORE_PANEL, RAIL_ITEMS, StudioPanel, StudioRail } from "./studio/StudioSidebar.jsx";
import StudioBuyBar from "./studio/StudioBuyBar.jsx";
import StartHereCard from "./studio/StartHereCard.jsx";
import { designsForTemplate } from "../designLibrary.js";
import { whatsappUrl } from "../../config/business";
import PreviewDialog from "./studio/PreviewDialog.jsx";
import Dialog from "../../components/ui/Dialog.jsx";
import Toast from "../../components/ui/Toast.jsx";
import { useEditorStore } from "../state/useEditorStore.js";
import { useAutosave, clearDraft } from "../hooks/useAutosave.js";
import { useRecentUploads } from "../hooks/useRecentUploads.js";
import { createImageLayer, createTextLayer, nextLayerId } from "../state/editorReducer.js";
import { measureTextLayerHeight } from "../engine/textMetrics.js";
import { exportDesign } from "../engine/exportDesign.js";
import { validateDesignForPrint } from "../engine/validation.js";
import { listCheckoutDesigns, removeCheckoutDesigns, saveCheckoutDesign } from "../checkoutDesigns.js";
import { storeBuyNowSession } from "../../utils/buyNowSession.js";
import { readImageFiles, ACCEPTED_TYPES } from "./UploadDropzone.jsx";
import { uploadDesignAssetRemote } from "../../api/designsApi.js";
import { useDesigns } from "../../hooks/useDesigns.js";
import { useCart } from "../../hooks/useCart.js";
import { useToast } from "../../hooks/useToast.js";
import { productPath } from "../../utils/productPath";

// A side nobody touched isn't printed, so it isn't sent to the shop.
const isBlankSide = (side) =>
  side.layers.every((layer) => layer.hidden) &&
  side.background?.type !== "gradient" &&
  ["", "#fff", "#ffffff"].includes((side.background?.value || "").toLowerCase());

// Signed-in customers' designs save to My Designs this long after they stop
// editing, so a design is never only in one browser.
const SERVER_AUTOSAVE_MS = 4000;
// The sheet that shows the product (options, quantity, change product) on phones.
const PRODUCT_PANEL = "product";

const optionsSummaryText = (design, template, product) => {
  const parts = template.options
    .filter((option) => design.options[option.id])
    .map((option) => `${option.label}: ${design.options[option.id]}`);
  return parts.length > 0 ? `Customized ${product.name} — ${parts.join(", ")}` : `Customized ${product.name}`;
};

/**
 * Studio container: owns the editor store and every cross-cutting flow
 * (upload, autosave, save, preview, print validation, add-to-cart).
 * Layout is delegated entirely to StudioShell — this file holds no
 * positioning.
 */
function DesignStudio({
  product,
  template,
  products = [],
  isProductListLoading = false,
  onProductChange,
  initialDesign = null,
  initialDesignId = null,
  initialDesignName = null,
  recoveredDraft = false,
}) {
  const navigate = useNavigate();
  const { toast, pushToast, dismiss } = useToast();
  const { addToCart, updateQuantity, items } = useCart();
  const { isAuthenticated, token, saveDesign, updateDesign, isSaving, isUpdating } = useDesigns();

  const store = useEditorStore({ template, productId: product.id, productName: product.name, initialDesign });
  const { design, ui, activeSide, selectedLayer, canUndo, canRedo, isDirty, actions, nudgeSelected } = store;

  const { uploads, rememberUpload, attachAssetUrl } = useRecentUploads({ isAuthenticated });

  const [projectName, setProjectName] = useState(initialDesignName || `${product.name} design`);
  // Closed by default: an always-open drawer cost the canvas ~256px to say
  // "upload something". The canvas empty state carries that invitation now,
  // which hands the width back to the workspace and makes the artboard the
  // first thing the eye lands on.
  const [activePanel, setActivePanel] = useState(null);
  const [quantity, setQuantity] = useState(product.minimumOrderQty || 1);
  const [showGrid, setShowGrid] = useState(false);
  const [showGuides, setShowGuides] = useState(true);
  // Rulers in millimetres put off most customers; they stay one tap away.
  const [showRulers, setShowRulers] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isAddingImage, setIsAddingImage] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [validationResult, setValidationResult] = useState(null);
  const [serverDesignId, setServerDesignId] = useState(initialDesignId);
  const [showDraftNotice, setShowDraftNotice] = useState(recoveredDraft);
  const [showEmptyState, setShowEmptyState] = useState(true);
  const [isPickingProduct, setIsPickingProduct] = useState(false);
  // "saved" | "saving" | "error" | null: what has happened on the server.
  const [saveStatus, setSaveStatus] = useState(initialDesignId ? "saved" : null);
  // A confirmation shown in the studio (switching product, leaving), instead
  // of the browser's own confirm box.
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const replaceInputRef = useRef(null);
  // Tells this design apart from another one for the same product until it has
  // an id of its own in My Designs.
  const sessionKeyRef = useRef(nextLayerId());

  const { draftSavedAt } = useAutosave({ productId: product.id, design, isDirty });

  const visibleLayerCount = useMemo(
    () =>
      Object.values(design.sides).reduce((count, side) => count + side.layers.filter((layer) => !layer.hidden).length, 0),
    [design],
  );

  // Print validation walks every layer on every side doing real geometry, so
  // it must not run synchronously per pointermove. Deferring lets drags stay
  // at full frame rate and the status pill settle a beat later.
  const deferredDesign = useDeferredValue(design);
  const validation = useMemo(
    () => validateDesignForPrint(deferredDesign, template),
    [deferredDesign, template],
  );
  // An empty design is how every design starts, not an error: the status bar
  // only reports problems once there is something on the canvas. Buying an
  // empty design is still stopped (and explained) at Add to cart / Buy now.
  const statusValidation = visibleLayerCount === 0 ? { errors: [], warnings: [] } : validation;

  const addImageLayers = useCallback(
    async (images) => {
      setIsAddingImage(true);
      try {
        for (const image of images) {
          const layer = createImageLayer({
            src: image.src,
            naturalWidth: image.naturalWidth,
            naturalHeight: image.naturalHeight,
            template,
            name: image.file.name.replace(/\.[^/.]+$/, "").slice(0, 40) || "Image",
          });
          actions.addLayer(layer);

          const uploadId = nextLayerId();
          rememberUpload({
            id: uploadId,
            name: layer.name,
            src: image.src,
            assetUrl: null,
            naturalWidth: image.naturalWidth,
            naturalHeight: image.naturalHeight,
          });

          // Object URLs die with the tab, so logged-in customers get the
          // asset persisted and both the layer and the recent-uploads entry
          // re-pointed at the durable URL.
          if (isAuthenticated && token) {
            try {
              // eslint-disable-next-line no-await-in-loop
              const uploaded = await uploadDesignAssetRemote(token, image.file);
              if (uploaded?.url) {
                actions.updateLayer(layer.id, { assetUrl: uploaded.url, src: uploaded.url }, { transient: true });
                attachAssetUrl(uploadId, uploaded.url);
              }
            } catch {
              pushToast({ type: "error", message: "Image added locally — uploading it to your account failed." });
            }
          }
        }
      } finally {
        setIsAddingImage(false);
      }
    },
    [actions, template, isAuthenticated, token, pushToast, rememberUpload, attachAssetUrl],
  );

  // Paste lives here, not in UploadDropzone: that component only mounts
  // while the Uploads panel is open, so a listener inside it meant paste
  // silently died on every other panel.
  useEffect(() => {
    const onPaste = async (event) => {
      const target = event.target;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
        return;
      }

      const files = [...(event.clipboardData?.items || [])]
        .filter((item) => item.kind === "file" && ACCEPTED_TYPES.includes(item.type))
        .map((item) => item.getAsFile())
        .filter(Boolean);

      if (files.length === 0) {
        return;
      }

      event.preventDefault();
      const { images, error } = await readImageFiles(files);
      if (error) {
        pushToast({ type: "error", message: error });
      }
      if (images.length > 0) {
        addImageLayers(images);
      }
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addImageLayers, pushToast]);

  const handleReuseUpload = useCallback(
    (upload) => {
      actions.addLayer(
        createImageLayer({
          src: upload.src,
          assetUrl: upload.assetUrl,
          naturalWidth: upload.naturalWidth,
          naturalHeight: upload.naturalHeight,
          template,
          name: upload.name,
        }),
      );
    },
    [actions, template],
  );

  const handleReplaceImage = useCallback(
    (event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file || !selectedLayer || selectedLayer.type !== "image") {
        return;
      }

      const src = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        actions.updateLayer(selectedLayer.id, {
          src,
          assetUrl: null,
          naturalWidth: image.naturalWidth,
          naturalHeight: image.naturalHeight,
          crop: { x: 0, y: 0, width: 1, height: 1 },
        });

        if (isAuthenticated && token) {
          uploadDesignAssetRemote(token, file)
            .then((uploaded) => {
              if (uploaded?.url) {
                actions.updateLayer(selectedLayer.id, { assetUrl: uploaded.url, src: uploaded.url }, { transient: true });
              }
            })
            .catch(() => {});
        }
      };
      image.src = src;
    },
    [actions, selectedLayer, isAuthenticated, token],
  );

  const persistDesign = useCallback(
    async ({ silent = false } = {}) => {
      if (!isAuthenticated) {
        if (!silent) {
          pushToast({ type: "error", message: "Log in to save designs to your account." });
        }
        return null;
      }

      try {
        const { previewDataUrl } = await exportDesign(design, template);
        const payload = {
          productId: product.id,
          productName: product.name,
          templateId: template.id,
          name: projectName,
          state: design,
          previewImage: previewDataUrl,
        };

        const saved = serverDesignId
          ? await updateDesign({ designId: serverDesignId, ...payload })
          : await saveDesign(payload);

        if (!serverDesignId) {
          setServerDesignId(saved.id);
        }

        actions.markSaved();
        clearDraft(product.id);
        if (!silent) {
          pushToast({ type: "success", message: "Design saved to My Designs." });
        }
        return saved;
      } catch (error) {
        if (!silent) {
          pushToast({ type: "error", message: error.message || "Couldn't save the design." });
        }
        return null;
      }
    },
    [isAuthenticated, design, template, product, projectName, serverDesignId, updateDesign, saveDesign, actions, pushToast],
  );

  /**
   * Everything a finished design has to do before it can be bought — flatten
   * to a print file, hand it to checkout, save the design — is identical
   * whether the customer is adding to the cart or buying now. Only the last
   * step differs, so only the last step branches.
   *
   * `otherDesigns` is the customer's answer when the cart already holds a
   * different design for this product: "keep" both, or "replace" it.
   */
  const runCheckoutHandoff = useCallback(
    async (mode, { otherDesigns } = {}) => {
      setValidationResult(null);
      setIsExporting(true);

      try {
        const isBuyNow = mode === "buynow";
        const alreadyInCart = items.some((item) => item.productId === product.id && !item.savedForLater);
        const inCart = isBuyNow ? [] : await listCheckoutDesigns({ scope: "cart", productId: product.id });
        const others = inCart.filter((entry) => ![serverDesignId, sessionKeyRef.current].includes(entry.key));

        if (alreadyInCart && others.length > 0 && !otherDesigns) {
          const answer = (choice) => () => handoffRef.current(mode, { otherDesigns: choice });
          setPendingConfirm({
            title: `Your cart already has a design for ${product.name}`,
            body: `Keep both to print ${quantity} of this design as well, or use only this one.`,
            cancelLabel: "Cancel",
            alternativeLabel: "Use only this one",
            onAlternative: answer("replace"),
            confirmLabel: "Keep both",
            onConfirm: answer("keep"),
          });
          return;
        }

        const { printFiles } = await exportDesign(design, template);
        const printed = printFiles.filter((file) => !isBlankSide(design.sides[file.sideId]));
        const optionsSummary = optionsSummaryText(design, template, product);
        const savedDesign = await persistDesign({ silent: true });
        const designKey = isBuyNow
          ? `${sessionKeyRef.current}-${Date.now()}`
          : savedDesign?.id || serverDesignId || sessionKeyRef.current;

        const problem = await saveCheckoutDesign({
          scope: isBuyNow ? "buynow" : "cart",
          key: designKey,
          productId: product.id,
          productName: product.name,
          quantity,
          optionsSummary,
          printFiles: (printed.length > 0 ? printed : printFiles.slice(0, 1)).map((file) => ({
            ...file,
            label: template.sides.find((side) => side.id === file.sideId)?.label,
          })),
        });

        if (problem) {
          pushToast({ type: "error", message: `This design can't be printed as it is. ${problem}` });
          return;
        }

        // Mark clean BEFORE clearing the draft: useAutosave flushes dirty
        // state on unmount, which would otherwise re-persist the draft the
        // moment we navigate away.
        actions.markSaved();
        clearDraft(product.id);

        if (isBuyNow) {
          // Straight to checkout without touching the cart. The session names
          // its design, so checkout sends that one and none of the cart's.
          const session = storeBuyNowSession({
            productId: product.id,
            quantity,
            customization: { optionsSummary, productName: product.name, designKey },
            unitPriceAtStart: product.price,
          });

          if (!session) {
            pushToast({ type: "error", message: "Couldn't start checkout in this browser. Add to cart instead." });
            return;
          }

          navigate(isAuthenticated ? "/checkout/address" : "/login", {
            state: isAuthenticated ? undefined : { from: "/checkout/address" },
          });
          return;
        }

        // The cart line is the total print run of this product's designs. Set,
        // don't stack: re-adding a design at 250 must land on 250 rather than
        // silently doubling it; only a second design adds to the total.
        const keepsOthers = alreadyInCart && otherDesigns === "keep";
        if (!keepsOthers) {
          await removeCheckoutDesigns(others.map((entry) => entry.id));
        }
        if (alreadyInCart) {
          const othersTotal = keepsOthers ? others.reduce((sum, entry) => sum + entry.quantity, 0) : 0;
          await updateQuantity(product.id, othersTotal + quantity);
        } else {
          await addToCart(product, quantity);
        }

        pushToast({ type: "success", message: `${product.name} with your design is in the cart.` });
        setTimeout(() => navigate("/cart"), 650);
      } catch (error) {
        pushToast({ type: "error", message: error.message || "Couldn't prepare the print file." });
      } finally {
        setIsExporting(false);
      }
    },
    [
      design,
      template,
      product,
      quantity,
      items,
      serverDesignId,
      isAuthenticated,
      updateQuantity,
      addToCart,
      persistDesign,
      actions,
      pushToast,
      navigate,
    ],
  );

  // The answer to "keep both?" arrives on a later render, so it must run that
  // render's version of the handoff.
  const handoffRef = useRef(runCheckoutHandoff);
  handoffRef.current = runCheckoutHandoff;

  // Both entry points run the same print-validation gate; the chosen mode is
  // held so "continue anyway" resumes the action the customer actually asked
  // for rather than always falling back to add-to-cart.
  const handleAddToCart = useCallback(() => {
    const result = validateDesignForPrint(design, template);
    if (result.errors.length > 0 || result.warnings.length > 0) {
      setValidationResult({ ...result, mode: "cart" });
      return;
    }
    runCheckoutHandoff("cart");
  }, [design, template, runCheckoutHandoff]);

  const handleBuyNow = useCallback(() => {
    const result = validateDesignForPrint(design, template);
    if (result.errors.length > 0 || result.warnings.length > 0) {
      setValidationResult({ ...result, mode: "buynow" });
      return;
    }
    runCheckoutHandoff("buynow");
  }, [design, template, runCheckoutHandoff]);

  const keptWhere = isAuthenticated ? "saved in My Designs" : "kept as a draft on this device";
  const handleBack = useCallback(() => {
    const leave = () => navigate(productPath(product));
    if (!isDirty) {
      leave();
      return;
    }
    setPendingConfirm({
      title: "Leave the design studio?",
      body: `Your design for ${product.name} is ${keptWhere}, so you can come back to it.`,
      confirmLabel: "Leave",
      onConfirm: leave,
    });
  }, [isDirty, navigate, product.id, product.name, keptWhere]);

  // Saving reports its real outcome, for the status next to the design name.
  const persistRef = useRef(persistDesign);
  persistRef.current = persistDesign;
  const inFlightRef = useRef(null);
  const saveToServer = useCallback(async ({ silent }) => {
    await inFlightRef.current;
    setSaveStatus("saving");
    inFlightRef.current = persistRef.current({ silent });
    const saved = await inFlightRef.current;
    inFlightRef.current = null;
    setSaveStatus(saved ? "saved" : "error");
    return saved;
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !isDirty || visibleLayerCount === 0) {
      return undefined;
    }
    const timer = setTimeout(() => saveToServer({ silent: true }), SERVER_AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [design, isAuthenticated, isDirty, visibleLayerCount, saveToServer]);

  // Guests: the design is already kept on this device, so Save takes them to
  // the quick phone sign-in that keeps it on every device (and back here).
  // On phones this is the only route, as the app bar's nudge has no room.
  const handleSignIn = useCallback(
    () => navigate("/login", { state: { from: `/customize/${product.id}`, method: "phone" } }),
    [navigate, product.id],
  );
  const handleSave = useCallback(() => {
    if (!isAuthenticated) {
      handleSignIn();
      return;
    }
    saveToServer({ silent: false });
  }, [isAuthenticated, handleSignIn, saveToServer]);
  const handlePreviewOpen = useCallback(() => setIsPreviewOpen(true), []);
  const handlePreviewClose = useCallback(() => setIsPreviewOpen(false), []);
  const handleToggleGrid = useCallback(() => setShowGrid((value) => !value), []);
  const handleToggleGuides = useCallback(() => setShowGuides((value) => !value), []);
  const handleToggleRulers = useCallback(() => setShowRulers((value) => !value), []);
  const handleClosePanel = useCallback(() => setActivePanel(null), []);
  const handleTriggerReplace = useCallback(() => replaceInputRef.current?.click(), []);
  const handleOpenUploads = useCallback(() => setActivePanel("uploads"), []);
  const handleOpenTemplates = useCallback(() => setActivePanel("starters"), []);
  const handleDismissEmptyState = useCallback(() => setShowEmptyState(false), []);
  const handleOpenProductPicker = useCallback(() => setIsPickingProduct(true), []);
  const handleCloseProductPicker = useCallback(() => setIsPickingProduct(false), []);
  const handleSelectProduct = useCallback(
    (nextId) => {
      setIsPickingProduct(false);
      if (nextId === product.id) {
        return;
      }
      const switchProduct = () => {
        setActivePanel(null);
        onProductChange?.(nextId);
      };
      if (!isDirty) {
        switchProduct();
        return;
      }
      // Switching product starts a new canvas, so say what happens to this
      // design. (This used to be the browser's confirm box, which some
      // browsers and assistive tools dismiss, leaving the product unchanged.)
      const nextName = products.find((item) => item.id === nextId)?.name || "the other product";
      setPendingConfirm({
        title: `Switch to ${nextName}?`,
        body: `Your design for ${product.name} is ${keptWhere}. Open it again from this product any time.`,
        confirmLabel: "Switch product",
        onConfirm: switchProduct,
      });
    },
    [product.id, product.name, isDirty, onProductChange, products, keptWhere],
  );
  const handleOpenProductDetails = useCallback(() => setActivePanel(PRODUCT_PANEL), []);
  const handleAddFirstText = useCallback(() => {
    const layer = createTextLayer({ template });
    layer.height = measureTextLayerHeight(layer);
    actions.addLayer(layer);
  }, [actions, template]);

  const sheetTitle = selectedLayer
    ? "Properties"
    : activePanel === PRODUCT_PANEL
      ? "Product"
      : activePanel === MORE_PANEL.id
        ? MORE_PANEL.label
        : RAIL_ITEMS.find((item) => item.id === activePanel)?.label || "";
  const showProductSheet = !selectedLayer && activePanel === PRODUCT_PANEL;

  // The start-here card replaces the sidebar's quick actions while it shows.
  const showStartCard = showEmptyState && visibleLayerCount === 0 && !activePanel && !showDraftNotice;

  return (
    // studio-scope reaches the dialogs too (preview, confirmations), which sit
    // outside the shell; display:contents keeps it out of the layout.
    <div className="studio-scope contents">
      <StudioShell
        appBar={
          <StudioAppBar
            projectName={projectName}
            onProjectNameChange={setProjectName}
            onBack={handleBack}
            sides={template.sides}
            activeSideId={ui.activeSideId}
            onSideChange={actions.setActiveSide}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={actions.undo}
            onRedo={actions.redo}
            isDirty={isDirty}
            isPersisting={isSaving || isUpdating}
            isExporting={isExporting}
            onPreview={handlePreviewOpen}
            onSave={handleSave}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            saveStatus={saveStatus}
            isAuthenticated={isAuthenticated}
            draftSavedAt={draftSavedAt}
            onSignIn={handleSignIn}
            helpUrl={whatsappUrl(`Hi Elite Impressions, I need help designing my ${product.name}.`)}
          />
        }
        buyBar={
          <StudioBuyBar
            product={product}
            quantity={quantity}
            onOpenDetails={handleOpenProductDetails}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            isExporting={isExporting}
          />
        }
        rail={
          <StudioRail
            activePanel={activePanel}
            onPanelChange={setActivePanel}
            showQuickActions={showEmptyState && activeSide.layers.length === 0 && !showStartCard}
            onUpload={handleOpenUploads}
            onAddText={handleAddFirstText}
            onBrowseTemplates={handleOpenTemplates}
            onDismissQuickActions={handleDismissEmptyState}
          />
        }
        panel={
          <StudioPanel
            activePanel={activePanel}
            onClose={handleClosePanel}
            template={template}
            productName={product.name}
            actions={actions}
            background={activeSide.background}
            layers={activeSide.layers}
            selectedLayerId={ui.selectedLayerId}
            onImagesReady={addImageLayers}
            isAddingImage={isAddingImage}
            recentUploads={uploads}
            onReuseUpload={handleReuseUpload}
          />
        }
        canvas={
          <StudioCanvas
            template={template}
            side={activeSide}
            ui={ui}
            selectedLayer={selectedLayer}
            actions={actions}
            nudgeSelected={nudgeSelected}
            canUndo={canUndo}
            canRedo={canRedo}
            showGrid={showGrid}
            onToggleGrid={handleToggleGrid}
            showGuides={showGuides}
            onToggleGuides={handleToggleGuides}
            showRulers={showRulers}
            onToggleRulers={handleToggleRulers}
          />
        }
        canvasOverlay={
          showStartCard ? (
            <StartHereCard
              template={template}
              productName={product.name}
              hasDesigns={designsForTemplate(template).length > 0}
              onChooseDesign={handleOpenTemplates}
              onUpload={handleOpenUploads}
              onAddText={handleAddFirstText}
              onDismiss={handleDismissEmptyState}
            />
          ) : null
        }
        inspector={
          <StudioInspector
            product={product}
            products={products}
            isProductListLoading={isProductListLoading}
            template={template}
            design={design}
            selectedLayer={selectedLayer}
            actions={actions}
            onReplaceImage={handleTriggerReplace}
            quantity={quantity}
            onQuantityChange={setQuantity}
            isPickingProduct={isPickingProduct}
            onOpenProductPicker={handleOpenProductPicker}
            onCloseProductPicker={handleCloseProductPicker}
            onSelectProduct={handleSelectProduct}
          />
        }
        statusBar={
          <StudioStatusBar
            template={template}
            validation={statusValidation}
            isEmpty={visibleLayerCount === 0}
            layerCount={activeSide.layers.length}
          />
        }
        sheet={
          <StudioSheet
            open={Boolean(selectedLayer || activePanel)}
            title={sheetTitle}
            onClose={selectedLayer ? () => actions.selectLayer(null) : handleClosePanel}
          >
            {selectedLayer || showProductSheet ? (
              <StudioInspector
                bare
                product={product}
                products={products}
                isProductListLoading={isProductListLoading}
                template={template}
                design={design}
                selectedLayer={selectedLayer}
                actions={actions}
                onReplaceImage={handleTriggerReplace}
                quantity={quantity}
                onQuantityChange={setQuantity}
                isPickingProduct={isPickingProduct}
                onOpenProductPicker={handleOpenProductPicker}
                onCloseProductPicker={handleCloseProductPicker}
                onSelectProduct={handleSelectProduct}
              />
            ) : (
              <StudioPanel
                bare
                activePanel={activePanel}
                template={template}
                productName={product.name}
                actions={actions}
                background={activeSide.background}
                layers={activeSide.layers}
                selectedLayerId={ui.selectedLayerId}
                onImagesReady={addImageLayers}
                isAddingImage={isAddingImage}
                recentUploads={uploads}
                onReuseUpload={handleReuseUpload}
                onSelectPanel={setActivePanel}
              />
            )}
          </StudioSheet>
        }
      />

      <Toast toast={toast} onDismiss={dismiss} placement="top-center" />

      {showDraftNotice && (
        <div className="fixed left-1/2 top-16 z-40 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl bg-white px-4 py-2 text-sm text-ink-700 shadow-overlay">
          <span>We restored the design you were working on.</span>
          <button
            type="button"
            onClick={() => {
              clearDraft(product.id);
              window.location.reload();
            }}
            className="text-xs font-semibold text-brand-600 hover:underline"
          >
            Start fresh
          </button>
          <button
            type="button"
            onClick={() => setShowDraftNotice(false)}
            className="text-xs font-semibold text-ink-500 hover:underline"
          >
            Keep
          </button>
        </div>
      )}

      <input
        ref={replaceInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        aria-label="Replace image"
        onChange={handleReplaceImage}
      />

      <PreviewDialog
        open={isPreviewOpen}
        onClose={handlePreviewClose}
        design={design}
        template={template}
        product={product}
      />

      <Dialog
        open={Boolean(pendingConfirm)}
        onClose={() => setPendingConfirm(null)}
        title={pendingConfirm?.title}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPendingConfirm(null)}
              className="rounded-lg bg-ink-100 px-4 py-2 text-xs font-semibold text-ink-800 transition-colors hover:bg-ink-200"
            >
              {pendingConfirm?.cancelLabel || "Stay here"}
            </button>
            {pendingConfirm?.alternativeLabel ? (
              <button
                type="button"
                onClick={() => {
                  const choose = pendingConfirm.onAlternative;
                  setPendingConfirm(null);
                  choose();
                }}
                className="rounded-lg bg-ink-100 px-4 py-2 text-xs font-semibold text-ink-800 transition-colors hover:bg-ink-200"
              >
                {pendingConfirm.alternativeLabel}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                const confirm = pendingConfirm?.onConfirm;
                setPendingConfirm(null);
                confirm?.();
              }}
              className="rounded-lg bg-brand-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-600"
            >
              {pendingConfirm?.confirmLabel}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-700">{pendingConfirm?.body}</p>
      </Dialog>

      <Dialog
        open={Boolean(validationResult)}
        onClose={() => setValidationResult(null)}
        size="md"
        title={validationResult?.errors.length ? "This design isn't ready to print" : "Check your design before continuing"}
        footer={
          <>
            <button
              type="button"
              onClick={() => setValidationResult(null)}
              className="rounded-lg bg-ink-100 px-4 py-2 text-xs font-semibold text-ink-800 transition-colors hover:bg-ink-200"
            >
              Keep editing
            </button>
            {validationResult && validationResult.errors.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  const mode = validationResult.mode || "cart";
                  setValidationResult(null);
                  runCheckoutHandoff(mode);
                }}
                className="rounded-lg bg-brand-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-600"
              >
                {validationResult?.mode === "buynow" ? "Buy now anyway" : "Add to cart anyway"}
              </button>
            )}
          </>
        }
      >
        <ul className="flex flex-col gap-2">
          {[...(validationResult?.errors || []), ...(validationResult?.warnings || [])].map((message) => (
            <li key={message} className="flex items-start gap-2 text-sm leading-relaxed text-ink-700">
              <AlertTriangle size={15} className="mt-0.5 shrink-0 text-gold-500" aria-hidden="true" />
              {message}
            </li>
          ))}
        </ul>
      </Dialog>
    </div>
  );
}

export default DesignStudio;
