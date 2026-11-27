/**
 * The fixed veil between the 3D scene and the page, and the haze under the
 * header. lib/stage sets each layer's strength and colour every frame; this
 * is only the markup. Without JS the even veil shows at full strength.
 */
export function StageVeil() {
  return (
    <>
      <div aria-hidden className="veil">
        <div className="veil-even" />
        <div className="veil-left" />
        <div className="veil-right" />
        <div className="veil-center" />
        <div className="veil-bottom" />
      </div>
      <div aria-hidden className="haze-top" />
    </>
  );
}
