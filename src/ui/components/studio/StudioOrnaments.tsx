/**
 * Midnight Cyber-Chrome decorative artwork for the Studio 3D workspace.
 *
 * Purely presentational: no interactive nodes, no pointer targets, no layout footprint.
 * Every mount is `aria-hidden`, its imagery carries `alt=""`, and nothing here is
 * reachable by keyboard, so the Studio grid, the 3D drag surface and the fullscreen
 * fallback keep their current geometry.
 *
 * Visibility is controlled by `studioLayout.css` only: the mounts are hidden by default
 * there, revealed from 1024px up, and removed again in the fullscreen fallback.
 *
 * They deliberately carry no HTML `hidden` attribute: Tailwind v4 preflight ships
 * `[hidden]:where(:not([hidden='until-found'])) { display: none !important }`, and that
 * `!important` outranks every author `display` declaration, so an attribute-carrying
 * mount could never be revealed from the stylesheet.
 */

import { type CSSProperties } from 'react';

const ASSET_BASE = `${import.meta.env.BASE_URL}image/y2k/`;

const chainAsset = { file: 'studio-chrome-chains.webp', width: 1728, height: 2304 } as const;
const cornerAsset = { file: 'studio-chrome-corner.webp', width: 2048, height: 2048 } as const;

const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
const SIDES = ['left', 'right'] as const;

/** Four-point sparkle star, drawn in a 12x12 box and filled from `currentColor`. */
const SPARKLE_PATH = 'M6 0 7.2 4.8 12 6 7.2 7.2 6 12 4.8 7.2 0 6 4.8 4.8Z';

/** Never interactive: the stylesheet additionally sets `pointer-events: none` on every mount. */
const decorative: CSSProperties = { pointerEvents: 'none' };

/** Two hanging chrome chains, one per outer edge. Mounted out of flow on `.studio-shell`. */
export function StudioChainOrnaments() {
  return (
    <div className="studio-chain-mount" aria-hidden="true" style={decorative}>
      {SIDES.map(side => (
        <div key={side} className={`studio-chain-rail studio-chain-rail--${side}`}>
          <div className="studio-chain">
            <div className="studio-chain-crop">
              <img src={ASSET_BASE + chainAsset.file} alt="" aria-hidden="true"
                width={chainAsset.width} height={chainAsset.height} loading="lazy" decoding="async" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Four mirrored chrome corner brackets for the centre portal. Mounted inside the preview frame. */
export function StudioPortalOrnaments() {
  return (
    <div className="studio-portal-ornaments" aria-hidden="true" style={decorative}>
      {CORNERS.map(corner => (
        <div key={corner} className={`studio-portal-corner studio-portal-corner--${corner}`}>
          <div className="studio-portal-corner-crop">
            <img src={ASSET_BASE + cornerAsset.file} alt="" aria-hidden="true"
              width={cornerAsset.width} height={cornerAsset.height} decoding="async" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Top-centre trapezium notch label for the portal. The label repeats the preview title
 * for sighted users only: the accessible `<h2 id="studio-preview-title">` stays the
 * single name of the section.
 */
export function StudioPortalNotch({ label }: { readonly label: string }) {
  return (
    <div className="studio-portal-notch" aria-hidden="true" style={decorative}>
      <span className="studio-portal-notch-label">{label}</span>
    </div>
  );
}

/**
 * Decorative Retro Y2K header marks: index numeral, diagonal cyber stripe and two
 * sparkle stars. Rendered inside the existing panel `<h2>` so the strip costs no extra
 * height and adds nothing to the heading's accessible name.
 */
export function StudioPanelHeaderMarks({ index }: { readonly index: '01' | '02' }) {
  return (
    <>
      <span aria-hidden="true" className="studio-panel-index">{index} //</span>
      <span aria-hidden="true" className="studio-panel-stripe" />
      <span aria-hidden="true" className="studio-panel-star studio-panel-star--lead">
        <svg viewBox="0 0 12 12" focusable="false" fill="currentColor"><path d={SPARKLE_PATH} /></svg>
      </span>
      <span aria-hidden="true" className="studio-panel-star studio-panel-star--trail">
        <svg viewBox="0 0 12 12" focusable="false" fill="currentColor"><path d={SPARKLE_PATH} /></svg>
      </span>
    </>
  );
}
