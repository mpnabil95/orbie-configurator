import { useId, useState } from "react";
import { offeredColors } from "../../../application/catalogAvailability";
import type { Product } from "../../../domain/controlledData";
import { useAvailability } from "../../catalog/catalogContext";
import StockLabel from "../../catalog/StockLabel";
import { formatSimulatedIdr, localizeColorLabel } from "../../format/display";
import { useLocale } from "../../i18n/localeContext";
import {
  countDecorativeSlots,
  formatReferenceDimensions,
} from "../beranda/anatomyCatalog";
import { showcaseProductName } from "../beranda/showcaseCatalog";
import { Sparkle } from "../shared/primitives";
import { productVisualPath, VISIBLE_SWATCH_LIMIT } from "./catalogView";

const UNIT_PATTERN =
  /(\(\d+(?:\.\d+)?\s*(?:mm|cm|m|g|kg)\)|\d+(?:\.\d+)?\s*(?:mm|cm|m|g|kg))/i;

function CatalogProductTitle({ name }: { name: string }) {
  const match = name.match(UNIT_PATTERN);

  if (!match || match.index === undefined) {
    return (
      <h3 className="font-display text-[17px] font-bold leading-snug tracking-[-0.01em] text-deep-ink">
        {name}
      </h3>
    );
  }

  const unit = match[0];
  const before = name.slice(0, match.index);
  const after = name.slice(match.index + unit.length);

  return (
    <h3 className="font-display text-[17px] font-bold leading-snug tracking-[-0.01em] text-deep-ink">
      {before}
      <span className="whitespace-nowrap">{unit}</span>
      {after}
    </h3>
  );
}

function CatalogFold() {
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="pointer-events-none absolute top-0 right-0 z-10 h-6 w-6 overflow-visible"
      style={{
        filter: "drop-shadow(-2px 2px 3px rgba(37, 36, 58, 0.07))",
      }}
    >
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#E6ECF7" />
          <stop offset="55%" stopColor="#F4F6FC" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
      </defs>
      <path
        d="M 0 0 L 0 20 Q 0 24 4 24 L 24 24 Z"
        fill={`url(#${gradientId})`}
      />
      <path
        d="M 0 0 L 0 20 Q 0 24 4 24 L 24 24"
        fill="none"
        className="stroke-[#D7DDEB] transition-colors duration-200 group-hover:stroke-[#BDA9FF]"
        strokeWidth="1"
      />
    </svg>
  );
}

export interface CatalogProductCardProps {
  readonly product: Product;
  readonly isStarter: boolean;
  readonly onInspect: (product: Product, colorId: string) => void;
}

export default function CatalogProductCard({
  product,
  isStarter,
  onInspect,
}: CatalogProductCardProps) {
  const { locale, copy } = useLocale();
  const page = copy.catalogPage;

  const productName = showcaseProductName(product, locale);
  const dimensions = formatReferenceDimensions(product);
  const slots = countDecorativeSlots(product);
  const roleLabel = copy.studio.roles[product.role];

  const colors = offeredColors(product, useAvailability());
  const visibleColors = colors.slice(0, VISIBLE_SWATCH_LIMIT);
  const remainingColors = colors.slice(VISIBLE_SWATCH_LIMIT);

  const [chosenColorId, setSelectedColorId] = useState(product.defaultColorId);
  // The chosen color may have been archived since.
  const selectedColorId = colors.some((color) => color.colorId === chosenColorId)
    ? chosenColorId
    : product.defaultColorId;
  const [previewColorId, setPreviewColorId] = useState<string | null>(null);
  const [colorsExpanded, setColorsExpanded] = useState(false);

  const activeColorId = previewColorId ?? selectedColorId;
  const activeColor =
    colors.find((color) => color.colorId === activeColorId) ??
    colors.find((color) => color.colorId === product.defaultColorId) ??
    colors[0];
  const activeColorLabel = activeColor
    ? localizeColorLabel(activeColor, locale)
    : product.defaultColorId;

  const panelId = `catalog-colors-${product.id}`;

  const previewHandlers = (colorId: string) => ({
    onMouseEnter: () => setPreviewColorId(colorId),
    onFocus: () => setPreviewColorId(colorId),
    onMouseLeave: () => setPreviewColorId(null),
    onBlur: () => setPreviewColorId(null),
  });

  return (
    <article
      data-selectable-card={product.id}
      className="group relative h-full transition duration-200 hover:-translate-y-0.5 hover:[filter:drop-shadow(0_12px_32px_rgba(82,99,255,0.08))]"
    >
      <div
        className="h-full rounded-[20px] bg-[#D7DDEB] p-[1px] transition-colors duration-200 group-hover:bg-[#BDA9FF]"
        style={{
          clipPath:
            "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)",
        }}
      >
        <div
          className="relative flex h-full w-full flex-col rounded-[19px] bg-paper-white p-5"
          style={{
            clipPath:
              "polygon(0 0, calc(100% - 23.4px) 0, 100% 23.4px, 100% 100%, 0 100%)",
          }}
        >
          <CatalogFold />

          <div className="mb-4 flex items-start justify-between gap-3 pr-6">
            <span className="rounded-pill border border-[#D7DDEB] bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-deep-ink/70">
              {roleLabel}
            </span>
            {isStarter ? (
              <span
                data-starter-badge="true"
                className="rounded-pill bg-soft-pink px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-deep-ink"
              >
                STARTER
              </span>
            ) : (
              <Sparkle className="h-4 w-4 text-lilac" />
            )}
          </div>

          <div
            className="relative h-48 overflow-hidden rounded-[16px] border border-[#E6EAF4] bg-[#F3F5FC]"
            style={{
              background:
                "radial-gradient(circle at 50% 42%, #FFFFFF 0%, #F3F5FC 64%)",
            }}
          >
            <img
              src={productVisualPath(product)}
              alt={productName}
              width={192}
              height={192}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-contain p-4"
            />
          </div>

          <div className="mt-4 flex flex-1 flex-col">
            <CatalogProductTitle name={productName} />

            <p className="mt-1 text-xs font-medium leading-relaxed text-ink-muted">
              {page.materialLabel}: {product.material}
              {dimensions ? ` • ${dimensions}` : ""}
            </p>

            {product.role === "chain" ? (
              <span
                data-slot-capacity={slots}
                className="mt-2 inline-flex w-fit rounded-pill border border-[#D7DDEB] bg-[#F3F5FC] px-2.5 py-1 text-[11px] font-semibold text-deep-ink/75"
              >
                {page.capacityLabel}: {slots}
              </span>
            ) : null}

            <div className="mt-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                {page.colorsLabel}
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <ul className="flex items-center gap-1.5">
                  {visibleColors.map((color) => {
                    const isSelected = selectedColorId === color.colorId;
                    return (
                      <li key={color.colorId}>
                        <button
                          type="button"
                          data-color-id={color.colorId}
                          aria-label={localizeColorLabel(color, locale)}
                          aria-pressed={isSelected}
                          title={localizeColorLabel(color, locale)}
                          onClick={() => setSelectedColorId(color.colorId)}
                          {...previewHandlers(color.colorId)}
                          className={`h-4 w-4 rounded-full border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5263FF] focus-visible:ring-offset-2 ${
                            isSelected
                              ? "border-[#5263FF] ring-2 ring-[#5263FF]/20"
                              : "border-[#D7DDEB] hover:border-[#5263FF]"
                          }`}
                          style={{ backgroundColor: color.hex }}
                        />
                      </li>
                    );
                  })}
                </ul>

                <span
                  aria-live="polite"
                  className="min-w-0 flex-1 truncate text-xs font-medium text-deep-ink/75"
                >
                  {activeColorLabel}
                </span>

                {remainingColors.length > 0 ? (
                  <button
                    type="button"
                    aria-expanded={colorsExpanded}
                    aria-controls={panelId}
                    onClick={() => setColorsExpanded((value) => !value)}
                    className="rounded-pill border border-[#D7DDEB] bg-white px-2 py-0.5 text-[11px] font-semibold text-deep-ink/75 transition hover:border-[#5263FF] hover:text-[#5263FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5263FF] focus-visible:ring-offset-2"
                  >
                    +{remainingColors.length}
                  </button>
                ) : null}
              </div>

              {remainingColors.length > 0 ? (
                <div
                  id={panelId}
                  hidden={!colorsExpanded}
                  className="mt-2 flex flex-wrap gap-1.5"
                >
                  {remainingColors.map((color) => {
                    const isSelected = selectedColorId === color.colorId;
                    const label = localizeColorLabel(color, locale);
                    return (
                      <button
                        key={color.colorId}
                        type="button"
                        data-color-id={color.colorId}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedColorId(color.colorId)}
                        {...previewHandlers(color.colorId)}
                        className={`inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-[11px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5263FF] focus-visible:ring-offset-2 ${
                          isSelected
                            ? "border-[#5263FF] bg-[#EEF1FF] text-deep-ink"
                            : "border-[#D7DDEB] bg-[#F8FAFF] text-deep-ink/80 hover:border-[#5263FF]"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 rounded-full border border-[#D7DDEB]"
                          style={{ backgroundColor: color.hex }}
                        />
                        {label}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#EDF0F7] pt-4">
            <span className="font-display text-lg font-bold tabular-nums text-[#5263FF]">
              {formatSimulatedIdr(product.unitPriceIdr)}
            </span>
            <StockLabel productId={product.id} />
            <button
              type="button"
              onClick={() => onInspect(product, selectedColorId)}
              className="rounded-pill border border-[#D7DDEB] bg-white px-3.5 py-1.5 text-xs font-semibold text-deep-ink transition hover:border-[#5263FF] hover:text-[#5263FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5263FF] focus-visible:ring-offset-2"
            >
              {page.inspect}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
