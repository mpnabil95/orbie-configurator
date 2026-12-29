const vaultAssets = {
  lock: 'vault-heart-lock.webp',
  heartChains: 'vault-heart-chains.webp',
  ballChains: 'vault-ball-chains.webp',
  star: 'vault-star-carabiner.webp',
  disc: 'vault-holo-disc.webp',
  plus: 'vault-chrome-plus.webp',
};

export function VaultIllustration({ asset, className }: {
  readonly asset: keyof typeof vaultAssets;
  readonly className: string;
}) {
  const chains = asset === 'heartChains' || asset === 'ballChains';
  return (
    <img alt="" aria-hidden="true" className={'vault-illustration ' + className}
      src={`${import.meta.env.BASE_URL}image/y2k/${vaultAssets[asset]}`}
      width={chains ? 1728 : 2048} height={chains ? 2304 : 2048}
      loading={asset === 'lock' || asset === 'plus' ? undefined : 'lazy'} decoding="async" />
  );
}

export function VaultChainOrnaments() {
  return (
    <div className="vault-chain-mount" aria-hidden="true">
      <div className="vault-chain-rail">
        <div className="vault-chain">
          <VaultIllustration asset="heartChains" className="vault-chain-image" />
        </div>
      </div>
      <div className="vault-chain-rail vault-chain-rail--right">
        <div className="vault-chain">
          <div className="vault-ball-chain-crop">
            <VaultIllustration asset="ballChains" className="vault-chain-image" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function VaultGridOrnaments() {
  return (
    <div className="vault-grid-ornaments" aria-hidden="true">
      <VaultIllustration asset="star" className="vault-grid-ornament vault-grid-ornament--left" />
      <VaultIllustration asset="disc" className="vault-grid-ornament vault-grid-ornament--right" />
    </div>
  );
}
