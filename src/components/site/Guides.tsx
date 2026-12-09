/**
 * Faint paired drafting rules fixed across every scene (Atlas "drafting overlay"). The outer pair
 * runs along the content frame (the same edges as `.wrap`), the inner two sit in the column gutters
 * that split the 12-column grid in thirds. Positions live in atlas.css.
 */
export default function Guides() {
  return (
    <div className="guides" aria-hidden="true">
      <i className="g-l" />
      <i className="g-a" />
      <i className="g-b" />
      <i className="g-r" />
    </div>
  );
}
