export function CatalogChainOrnaments() {
  return (
    <div className="catalog-chain-mount" aria-hidden="true">
      {(['left', 'right'] as const).map(side => (
        <div key={side} className={`catalog-chain-rail catalog-chain-rail--${side}`}>
          <div className="catalog-chain">
            <div className="catalog-chain-crop">
              <img src={`${import.meta.env.BASE_URL}image/y2k/catalog-pearl-ribbon-chain.webp`}
                alt="" aria-hidden="true" width={1728} height={2304} loading="lazy" decoding="async" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function CatalogOrnament({ kind }: { readonly kind: 'bow' | 'tag' | 'butterfly' }) {
  return (
    <img className={`catalog-ornament catalog-ornament--${kind}`}
      src={`${import.meta.env.BASE_URL}image/y2k/catalog-chrome-${kind}.webp`}
      alt="" aria-hidden="true" width={2048} height={2048} loading="lazy" decoding="async" />
  );
}
