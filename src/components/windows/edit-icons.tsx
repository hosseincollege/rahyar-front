type RahcomEditIconProps = { size?: number };

function PencilMask({ size, src }: { size: number; src: string }) {
  const style = {
    width: size,
    height: size,
    maskImage: `url(${src})`,
    WebkitMaskImage: `url(${src})`,
    maskSize: 'contain',
    WebkitMaskSize: 'contain',
    maskRepeat: 'no-repeat',
    WebkitMaskRepeat: 'no-repeat',
    maskPosition: 'center',
    WebkitMaskPosition: 'center',
  } as const;

  return <span aria-hidden="true" className="inline-block shrink-0 bg-current" style={style} />;
}

export function RahcomOutlineEditIcon({ size = 16 }: RahcomEditIconProps) {
  return <PencilMask size={size} src="/icons/rahcom-pencil-outline.png" />;
}

export function RahcomFilledEditIcon({ size = 16 }: RahcomEditIconProps) {
  return <PencilMask size={size} src="/icons/rahcom-pencil-filled.png" />;
}
