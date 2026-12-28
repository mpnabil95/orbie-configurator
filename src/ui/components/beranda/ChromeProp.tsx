const props = {
  frame: ['chrome-frame.webp', 1728, 2304],
  chains: ['chrome-chains.webp', 1728, 2304],
  heart: ['chrome-heart.webp', 2048, 2048],
  star: ['chrome-star-orbit.webp', 2048, 2048],
  corner: ['chrome-corner.webp', 2048, 2048],
} as const;

export default function ChromeProp({ asset, className, eager = false }: {
  readonly asset: keyof typeof props;
  readonly className: string;
  readonly eager?: boolean;
}) {
  const [file, width, height] = props[asset];
  return (
    <img
      src={`${import.meta.env.BASE_URL}image/y2k/${file}`}
      className={`chrome-prop ${className}`}
      width={width}
      height={height}
      alt=""
      aria-hidden="true"
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}
